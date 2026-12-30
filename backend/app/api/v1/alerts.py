"""Alert configuration CRUD + history with toggle, mark-read, unread count."""

from datetime import datetime
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, update, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_user
from app.core.database import get_db
from app.models.alert import AlertConfig, AlertHistory
from app.models.user import User

router = APIRouter()


# ── Schemas ─────────────────────────────────────────────

class AlertConfigCreate(BaseModel):
    ticker: str = Field(max_length=10)
    alert_type: str  # grade_change / risk_warning / alignment_shift / scenario_change / supply_anomaly
    threshold: dict | None = None
    channel: str = "push"  # push / in_app / email
    notify_interval: str = "on_change"  # on_change / daily / weekly


class AlertConfigUpdate(BaseModel):
    alert_type: str | None = None
    channel: str | None = None
    notify_interval: str | None = None


class AlertConfigResponse(BaseModel):
    id: int
    ticker: str
    alert_type: str
    threshold: dict | None
    channel: str
    notify_interval: str
    is_active: bool

    model_config = {"from_attributes": True}


class AlertHistoryResponse(BaseModel):
    id: int
    ticker: str | None
    alert_type: str | None
    message: str | None
    sent_at: datetime
    is_read: bool

    model_config = {"from_attributes": True}


class UnreadCountResponse(BaseModel):
    count: int


# ── Config CRUD ─────────────────────────────────────────

@router.get("", response_model=list[AlertConfigResponse])
async def list_alerts(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """List all alert configurations for the current user."""
    result = await db.execute(
        select(AlertConfig).where(AlertConfig.user_id == user.id).order_by(AlertConfig.id.desc())
    )
    return result.scalars().all()


@router.post("", response_model=AlertConfigResponse, status_code=201)
async def create_alert(
    req: AlertConfigCreate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new alert configuration."""
    alert = AlertConfig(
        user_id=user.id,
        ticker=req.ticker,
        alert_type=req.alert_type,
        threshold=req.threshold,
        channel=req.channel,
        notify_interval=req.notify_interval,
    )
    db.add(alert)
    await db.commit()
    await db.refresh(alert)
    return alert


@router.patch("/{alert_id}", response_model=AlertConfigResponse)
async def update_alert(
    alert_id: int,
    req: AlertConfigUpdate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Update alert_type or channel for an alert configuration."""
    result = await db.execute(
        select(AlertConfig).where(AlertConfig.id == alert_id, AlertConfig.user_id == user.id)
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    if req.alert_type is not None:
        alert.alert_type = req.alert_type
    if req.channel is not None:
        alert.channel = req.channel
    if req.notify_interval is not None:
        alert.notify_interval = req.notify_interval
    await db.commit()
    await db.refresh(alert)
    return alert


@router.patch("/{alert_id}/toggle", response_model=AlertConfigResponse)
async def toggle_alert(
    alert_id: int,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Toggle is_active for an alert configuration."""
    result = await db.execute(
        select(AlertConfig).where(AlertConfig.id == alert_id, AlertConfig.user_id == user.id)
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.is_active = not alert.is_active
    await db.commit()
    await db.refresh(alert)
    return alert


@router.delete("/{alert_id}", status_code=204)
async def delete_alert(
    alert_id: int,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete an alert configuration."""
    result = await db.execute(
        select(AlertConfig).where(AlertConfig.id == alert_id, AlertConfig.user_id == user.id)
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    await db.delete(alert)
    await db.commit()


# ── History ─────────────────────────────────────────────

@router.get("/history", response_model=list[AlertHistoryResponse])
async def alert_history(
    limit: int = Query(50, ge=1, le=200),
    unread_only: bool = Query(False),
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Get alert history, optionally filtered to unread only."""
    query = select(AlertHistory).where(AlertHistory.user_id == user.id)
    if unread_only:
        query = query.where(AlertHistory.is_read.is_(False))
    query = query.order_by(AlertHistory.sent_at.desc()).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/history/unread-count", response_model=UnreadCountResponse)
async def unread_count(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the number of unread alerts."""
    result = await db.execute(
        select(func.count()).select_from(AlertHistory).where(
            AlertHistory.user_id == user.id,
            AlertHistory.is_read.is_(False),
        )
    )
    return UnreadCountResponse(count=result.scalar() or 0)


@router.patch("/history/{history_id}/read")
async def mark_read(
    history_id: int,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Mark a single alert as read."""
    result = await db.execute(
        select(AlertHistory).where(AlertHistory.id == history_id, AlertHistory.user_id == user.id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Alert history not found")
    item.is_read = True
    await db.commit()
    return {"status": "ok"}


@router.patch("/history/read-all")
async def mark_all_read(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Mark all alerts as read for the current user."""
    await db.execute(
        update(AlertHistory)
        .where(AlertHistory.user_id == user.id, AlertHistory.is_read.is_(False))
        .values(is_read=True)
    )
    await db.commit()
    return {"status": "ok"}
