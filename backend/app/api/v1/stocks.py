from datetime import datetime

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.stock import Stock
from app.models.ohlcv import OHLCV

router = APIRouter()


class StockResponse(BaseModel):
    id: int
    ticker: str
    name: str
    name_en: str | None
    market: str
    sector: str | None
    sector_code: str | None
    is_active: bool

    model_config = {"from_attributes": True}


class StockListResponse(BaseModel):
    items: list[StockResponse]
    total: int


@router.get("", response_model=StockListResponse)
async def list_stocks(
    q: str | None = Query(None, description="종목명/코드 검색"),
    market: str | None = Query(None, description="KOSPI / KOSDAQ"),
    sector: str | None = Query(None, description="업종 필터"),
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
):
    query = select(Stock).where(Stock.is_active.is_(True))

    if q:
        query = query.where(or_(
            Stock.name.ilike(f"%{q}%"),
            Stock.name_en.ilike(f"%{q}%"),
            Stock.ticker.ilike(f"%{q}%"),
        ))
    if market:
        query = query.where(Stock.market == market.upper())
    if sector:
        query = query.where(Stock.sector == sector)

    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    result = await db.execute(query.order_by(Stock.ticker).offset(offset).limit(limit))
    items = result.scalars().all()
    return StockListResponse(items=items, total=total)


@router.get("/{ticker}", response_model=StockResponse)
async def get_stock(ticker: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Stock).where(Stock.ticker == ticker))
    stock = result.scalar_one_or_none()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")
    return stock


class OHLCVResponse(BaseModel):
    time: datetime
    open: float
    high: float
    low: float
    close: float
    volume: int

    model_config = {"from_attributes": True}


@router.get("/{ticker}/ohlcv", response_model=list[OHLCVResponse])
async def get_ohlcv(
    ticker: str,
    timeframe: str = Query("D"),
    limit: int = Query(200, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    # DISTINCT ON (날짜) — 같은 날짜 중복 행 제거 (demo 데이터와 백필 데이터 혼재 방지)
    # 날짜별로 가장 빠른 타임스탬프(백필 00:00:00) 우선 선택
    from sqlalchemy import text as sa_text
    result = await db.execute(
        sa_text("""
            SELECT DISTINCT ON (DATE(time AT TIME ZONE 'UTC'))
                time, ticker, timeframe, open, high, low, close, volume
            FROM ohlcv
            WHERE ticker = :ticker AND timeframe = :timeframe
            ORDER BY DATE(time AT TIME ZONE 'UTC') DESC, time ASC
            LIMIT :limit
        """),
        {"ticker": ticker, "timeframe": timeframe, "limit": limit},
    )
    rows = result.mappings().all()
    # 오름차순 정렬 후 반환
    sorted_rows = sorted(rows, key=lambda r: r["time"])
    return [
        OHLCVResponse(
            time=r["time"],
            open=float(r["open"]),
            high=float(r["high"]),
            low=float(r["low"]),
            close=float(r["close"]),
            volume=int(r["volume"]),
        )
        for r in sorted_rows
    ]
