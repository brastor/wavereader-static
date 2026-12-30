"""Browser push subscription management."""

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_user
from app.config import settings
from app.core.database import get_db
from app.models.oauth import PushSubscription
from app.models.user import User
from app.services.push_service import is_push_endpoint

router = APIRouter()


class PushSubscribeRequest(BaseModel):
    endpoint: str
    p256dh: str
    auth: str


@router.get("/vapid-key")
async def get_vapid_key():
    return {"public_key": settings.VAPID_PUBLIC_KEY}


@router.post("/subscribe", status_code=201)
async def subscribe(
    req: PushSubscribeRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    if not is_push_endpoint(req.endpoint):
        raise HTTPException(status_code=400, detail="Unsupported push endpoint")
    res = await db.execute(
        select(PushSubscription).where(
            PushSubscription.user_id == user.id,
            PushSubscription.endpoint == req.endpoint,
        )
    )
    existing = res.scalar_one_or_none()
    if existing:
        existing.p256dh = req.p256dh
        existing.auth = req.auth
    else:
        db.add(PushSubscription(user_id=user.id, endpoint=req.endpoint, p256dh=req.p256dh, auth=req.auth))
    await db.commit()
    return {"status": "subscribed"}


@router.delete("/subscribe")
async def unsubscribe(
    req: PushSubscribeRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PushSubscription).where(
            PushSubscription.user_id == user.id,
            PushSubscription.endpoint == req.endpoint,
        )
    )
    sub = res.scalar_one_or_none()
    if sub:
        await db.delete(sub)
        await db.commit()
    return {"status": "unsubscribed"}
