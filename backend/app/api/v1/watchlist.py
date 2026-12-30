"""Watchlist API — star/bookmark stocks without buy price."""

from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_user
from app.core.database import get_db
from app.models.watchlist import WatchlistItem
from app.models.user import User

router = APIRouter()


class WatchlistAdd(BaseModel):
    ticker: str = Field(max_length=10)


class WatchlistItemResponse(BaseModel):
    id: int
    ticker: str
    name: str
    name_en: str | None
    market: str
    sector: str | None
    grade: str | None
    overall_direction: str | None
    agreement_ratio: float | None
    current_price: float | None
    price_change_pct: float | None
    added_at: str


@router.get("", response_model=list[WatchlistItemResponse])
async def list_watchlist(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(text("""
        WITH latest_grades AS (
            SELECT DISTINCT ON (ticker) ticker, grade, mtf_alignment
            FROM entry_grades ORDER BY ticker, graded_at DESC
        ),
        latest_waves AS (
            SELECT DISTINCT ON (ticker, timeframe) ticker, timeframe, regime_score, direction
            FROM wave_analysis
            WHERE timeframe IN ('M','W','D')
              AND ticker IN (SELECT ticker FROM watchlist_items WHERE user_id = :uid)
            ORDER BY ticker, timeframe, analyzed_at DESC
        ),
        latest_prices AS (
            SELECT DISTINCT ON (ticker) ticker, close AS current_price
            FROM ohlcv WHERE timeframe = 'D' ORDER BY ticker, time DESC
        ),
        prev_prices AS (
            SELECT DISTINCT ON (ticker) ticker, close AS prev_close
            FROM ohlcv WHERE timeframe = 'D'
            ORDER BY ticker, time DESC
            OFFSET 0
        )
        SELECT
            wi.id, wi.ticker, wi.added_at,
            s.name, s.name_en, s.market, s.sector,
            lg.grade,
            eg.overall_direction,
            eg.agreement_ratio,
            lp.current_price,
            lp2.prev_close
        FROM watchlist_items wi
        JOIN stocks s ON s.ticker = wi.ticker
        LEFT JOIN latest_grades lg ON lg.ticker = wi.ticker
        LEFT JOIN (
            SELECT DISTINCT ON (ticker) ticker,
                CASE WHEN weighted > 0.1 THEN 'bull' WHEN weighted < -0.1 THEN 'bear' ELSE 'neutral' END AS overall_direction,
                agreement AS agreement_ratio
            FROM (
                SELECT ticker,
                    SUM(CASE WHEN timeframe='M' THEN 0.4*regime_score
                              WHEN timeframe='W' THEN 0.35*regime_score
                              WHEN timeframe='D' THEN 0.25*regime_score ELSE 0 END) AS weighted,
                    AVG(CASE WHEN direction IS NOT NULL THEN 1.0 ELSE 0.0 END) AS agreement
                FROM latest_waves
                GROUP BY ticker
            ) t
        ) eg ON eg.ticker = wi.ticker
        LEFT JOIN latest_prices lp ON lp.ticker = wi.ticker
        LEFT JOIN LATERAL (
            SELECT close AS prev_close FROM ohlcv
            WHERE ticker = wi.ticker AND timeframe = 'D'
            ORDER BY time DESC LIMIT 1 OFFSET 1
        ) lp2 ON true
        WHERE wi.user_id = :uid
        ORDER BY wi.added_at DESC
    """), {"uid": user.id})

    rows = result.fetchall()
    items = []
    for r in rows:
        current = float(r[10]) if r[10] else None
        prev = float(r[11]) if r[11] else None
        change_pct = ((current - prev) / prev * 100) if current and prev and prev > 0 else None
        items.append(WatchlistItemResponse(
            id=r[0],
            ticker=r[1],
            added_at=r[2].isoformat() if r[2] else "",
            name=r[3],
            name_en=r[4],
            market=r[5],
            sector=r[6],
            grade=r[7],
            overall_direction=r[8],
            agreement_ratio=float(r[9]) if r[9] else None,
            current_price=current,
            price_change_pct=round(change_pct, 2) if change_pct is not None else None,
        ))
    return items


@router.post("", status_code=201)
async def add_to_watchlist(
    req: WatchlistAdd,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    check = await db.execute(text("SELECT ticker FROM stocks WHERE ticker = :t"), {"t": req.ticker})
    if not check.scalar():
        raise HTTPException(status_code=404, detail=f"Stock {req.ticker} not found")

    exists = await db.execute(
        select(WatchlistItem).where(
            WatchlistItem.user_id == user.id,
            WatchlistItem.ticker == req.ticker,
        )
    )
    if exists.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Already in watchlist")

    item = WatchlistItem(user_id=user.id, ticker=req.ticker)
    db.add(item)
    await db.commit()
    return {"ticker": req.ticker, "status": "added"}


@router.delete("/{ticker}", status_code=204)
async def remove_from_watchlist(
    ticker: str,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WatchlistItem).where(
            WatchlistItem.user_id == user.id,
            WatchlistItem.ticker == ticker,
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Not in watchlist")
    await db.delete(item)
    await db.commit()


@router.get("/tickers", response_model=list[str])
async def watchlist_tickers(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Return only ticker list — used by frontend for fast membership check."""
    result = await db.execute(
        select(WatchlistItem.ticker).where(WatchlistItem.user_id == user.id)
    )
    return [r[0] for r in result.fetchall()]
