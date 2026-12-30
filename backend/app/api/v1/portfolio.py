"""Portfolio management API — positions CRUD + analysis summary + daily history."""

from datetime import datetime
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, text, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_user
from app.core.database import get_db
from app.models.portfolio import PortfolioPosition
from app.models.user import User

router = APIRouter()

# Approximate exchange rates (KRW base)
FX = {"USD": 1380, "JPY": 9.2}
US_MARKETS = {"NYSE", "NASDAQ"}
JP_MARKETS = {"TSE"}
KR_MARKETS = {"KOSPI", "KOSDAQ"}


def fx_rate(market: str) -> float:
    if market in US_MARKETS:
        return float(FX["USD"])
    if market in JP_MARKETS:
        return float(FX["JPY"])
    return 1.0


def market_region(market: str) -> str:
    if market in KR_MARKETS:
        return "KR"
    if market in US_MARKETS:
        return "US"
    if market in JP_MARKETS:
        return "JP"
    return "OTHER"


class HistoryPoint(BaseModel):
    date: str
    total_value: float
    total_invest: float
    pnl: float
    pnl_pct: float


# ── Request / Response schemas ──────────────────────────

class PositionCreate(BaseModel):
    ticker: str = Field(max_length=10)
    buy_price: float = Field(gt=0)
    quantity: int = Field(gt=0)
    memo: str | None = Field(None, max_length=200)


class PositionUpdate(BaseModel):
    buy_price: float | None = Field(None, gt=0)
    quantity: int | None = Field(None, gt=0)
    memo: str | None = Field(None, max_length=200)


class PositionResponse(BaseModel):
    id: int
    ticker: str
    buy_price: float
    quantity: int
    memo: str | None
    added_at: str

    model_config = {"from_attributes": True}


class PositionAnalysis(BaseModel):
    id: int
    ticker: str
    name: str
    name_en: str | None
    market: str
    region: str
    sector: str | None
    buy_price: float
    quantity: int
    memo: str | None
    current_price: float | None
    pnl: float | None
    pnl_pct: float | None
    fx: float
    grade: str | None
    grade_explanation: str | None
    tb_probability: float | None
    overall_direction: str | None
    alignment_score: float | None
    agreement_ratio: float | None
    layers: list[dict]


class PortfolioSummaryResponse(BaseModel):
    positions: list[PositionAnalysis]
    summary: dict


# ── CRUD endpoints ──────────────────────────────────────

@router.get("", response_model=list[PositionResponse])
async def list_positions(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """List all portfolio positions for the current user."""
    result = await db.execute(
        select(PortfolioPosition)
        .where(PortfolioPosition.user_id == user.id)
        .order_by(PortfolioPosition.added_at.desc())
    )
    positions = result.scalars().all()
    return [
        PositionResponse(
            id=p.id,
            ticker=p.ticker,
            buy_price=float(p.buy_price),
            quantity=p.quantity,
            memo=p.memo,
            added_at=p.added_at.isoformat() if p.added_at else "",
        )
        for p in positions
    ]


@router.post("", response_model=PositionResponse, status_code=201)
async def add_position(
    req: PositionCreate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Add a stock position to the portfolio."""
    # Check ticker exists
    check = await db.execute(text("SELECT ticker FROM stocks WHERE ticker = :t"), {"t": req.ticker})
    if not check.scalar():
        raise HTTPException(status_code=404, detail=f"Stock {req.ticker} not found")

    pos = PortfolioPosition(
        user_id=user.id,
        ticker=req.ticker,
        buy_price=req.buy_price,
        quantity=req.quantity,
        memo=req.memo,
    )
    db.add(pos)
    await db.commit()
    await db.refresh(pos)
    return PositionResponse(
        id=pos.id,
        ticker=pos.ticker,
        buy_price=float(pos.buy_price),
        quantity=pos.quantity,
        memo=pos.memo,
        added_at=pos.added_at.isoformat() if pos.added_at else "",
    )


@router.patch("/{position_id}", response_model=PositionResponse)
async def update_position(
    position_id: int,
    req: PositionUpdate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Update buy_price, quantity, or memo of a position."""
    result = await db.execute(
        select(PortfolioPosition).where(
            PortfolioPosition.id == position_id,
            PortfolioPosition.user_id == user.id,
        )
    )
    pos = result.scalar_one_or_none()
    if not pos:
        raise HTTPException(status_code=404, detail="Position not found")

    if req.buy_price is not None:
        pos.buy_price = req.buy_price
    if req.quantity is not None:
        pos.quantity = req.quantity
    if req.memo is not None:
        pos.memo = req.memo

    await db.commit()
    await db.refresh(pos)
    return PositionResponse(
        id=pos.id,
        ticker=pos.ticker,
        buy_price=float(pos.buy_price),
        quantity=pos.quantity,
        memo=pos.memo,
        added_at=pos.added_at.isoformat() if pos.added_at else "",
    )


@router.delete("/{position_id}", status_code=204)
async def remove_position(
    position_id: int,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Remove a position from the portfolio."""
    result = await db.execute(
        select(PortfolioPosition).where(
            PortfolioPosition.id == position_id,
            PortfolioPosition.user_id == user.id,
        )
    )
    pos = result.scalar_one_or_none()
    if not pos:
        raise HTTPException(status_code=404, detail="Position not found")
    await db.delete(pos)
    await db.commit()


# ── Analysis summary endpoint ───────────────────────────

@router.get("/analysis", response_model=PortfolioSummaryResponse)
async def portfolio_analysis(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Get portfolio with full wave/grade analysis for each position."""
    result = await db.execute(text("""
        WITH positions AS (
            SELECT pp.id, pp.ticker, pp.buy_price, pp.quantity, pp.memo
            FROM portfolio_positions pp
            WHERE pp.user_id = :uid
        ),
        latest_waves AS (
            SELECT DISTINCT ON (ticker, timeframe)
                ticker, timeframe, regime_score, direction, confidence
            FROM wave_analysis
            ORDER BY ticker, timeframe, analyzed_at DESC
        ),
        latest_grades AS (
            SELECT DISTINCT ON (ticker)
                ticker, grade, tb_probability, mtf_alignment, explanation
            FROM entry_grades
            ORDER BY ticker, graded_at DESC
        ),
        latest_prices AS (
            SELECT DISTINCT ON (ticker) ticker, close as current_price
            FROM ohlcv WHERE timeframe = 'D'
            ORDER BY ticker, time DESC
        )
        SELECT
            p.id, p.ticker, p.buy_price, p.quantity, p.memo,
            s.name, s.name_en, s.market, s.sector,
            lp.current_price,
            lg.grade, lg.explanation, lg.tb_probability,
            lw.timeframe, lw.regime_score, lw.direction, lw.confidence
        FROM positions p
        JOIN stocks s ON s.ticker = p.ticker
        LEFT JOIN latest_prices lp ON lp.ticker = p.ticker
        LEFT JOIN latest_grades lg ON lg.ticker = p.ticker
        LEFT JOIN latest_waves lw ON lw.ticker = p.ticker
        ORDER BY p.ticker,
            CASE lw.timeframe
                WHEN 'M' THEN 1 WHEN 'W' THEN 2 WHEN 'D' THEN 3
                WHEN '60m' THEN 4 WHEN '15m' THEN 5 WHEN '5m' THEN 6
            END
    """), {"uid": user.id})
    rows = result.fetchall()

    positions_map: dict[int, PositionAnalysis] = {}
    for r in rows:
        pos_id = r[0]
        if pos_id not in positions_map:
            buy_price = float(r[2])
            quantity = int(r[3])
            market = r[7]
            current_price = float(r[9]) if r[9] else None
            pnl = (current_price - buy_price) * quantity if current_price else None
            pnl_pct = ((current_price - buy_price) / buy_price) * 100 if current_price and buy_price > 0 else None
            rate = fx_rate(market)

            positions_map[pos_id] = PositionAnalysis(
                id=pos_id,
                ticker=r[1],
                name=r[5],
                name_en=r[6],
                market=market,
                region=market_region(market),
                sector=r[8],
                buy_price=buy_price,
                quantity=quantity,
                memo=r[4],
                current_price=current_price,
                pnl=round(pnl, 2) if pnl is not None else None,
                pnl_pct=round(pnl_pct, 2) if pnl_pct is not None else None,
                fx=rate,
                grade=r[10],
                grade_explanation=r[11],
                tb_probability=float(r[12]) if r[12] else None,
                overall_direction=None,
                alignment_score=None,
                agreement_ratio=None,
                layers=[],
            )

        # Add wave layer
        if r[13]:  # timeframe
            positions_map[pos_id].layers.append({
                "timeframe": r[13],
                "regime_score": float(r[14]) if r[14] is not None else 0,
                "direction": r[15] or "neutral",
                "confidence": float(r[16]) if r[16] is not None else 0,
            })

    # Calculate MTF alignment for each position
    WEIGHTS = {"M": 0.40, "W": 0.35, "D": 0.25}
    for pos in positions_map.values():
        scores = {}
        for layer in pos.layers:
            tf = layer["timeframe"]
            if tf in WEIGHTS:
                scores[tf] = layer["regime_score"]
        if scores:
            weighted = sum(WEIGHTS.get(k, 0) * v for k, v in scores.items())
            signs = [1 if v > 0.1 else (-1 if v < -0.1 else 0) for v in scores.values()]
            agreement = sum(1 for s in signs if s == signs[0]) / len(signs) if signs else 0
            pos.alignment_score = round(weighted, 3)
            pos.agreement_ratio = round(agreement, 3)
            pos.overall_direction = "bull" if weighted > 0.1 else ("bear" if weighted < -0.1 else "neutral")

    position_list = list(positions_map.values())

    # Build summary — all values in KRW via fx conversion
    total_invest_krw = sum(p.buy_price * p.quantity * p.fx for p in position_list)
    total_current_krw = sum((p.current_price or p.buy_price) * p.quantity * p.fx for p in position_list)
    total_pnl_krw = total_current_krw - total_invest_krw

    # Per-region breakdown (native currency)
    regions: dict[str, dict] = {}
    for p in position_list:
        r = p.region
        if r not in regions:
            regions[r] = {"count": 0, "invest": 0.0, "current": 0.0, "invest_krw": 0.0, "current_krw": 0.0}
        regions[r]["count"] += 1
        regions[r]["invest"] += p.buy_price * p.quantity
        regions[r]["current"] += (p.current_price or p.buy_price) * p.quantity
        regions[r]["invest_krw"] += p.buy_price * p.quantity * p.fx
        regions[r]["current_krw"] += (p.current_price or p.buy_price) * p.quantity * p.fx
    for v in regions.values():
        v["pnl"] = round(v["current"] - v["invest"], 2)
        v["pnl_krw"] = round(v["current_krw"] - v["invest_krw"], 0)
        v["invest"] = round(v["invest"], 2)
        v["current"] = round(v["current"], 2)
        v["invest_krw"] = round(v["invest_krw"], 0)
        v["current_krw"] = round(v["current_krw"], 0)

    grades = [p.grade for p in position_list if p.grade]
    summary = {
        "position_count": len(position_list),
        "total_invest_krw": round(total_invest_krw, 0),
        "total_current_krw": round(total_current_krw, 0),
        "total_pnl_krw": round(total_pnl_krw, 0),
        "total_pnl_pct": round((total_pnl_krw / total_invest_krw) * 100, 2) if total_invest_krw > 0 else 0,
        "usd_krw": FX["USD"],
        "jpy_krw": FX["JPY"],
        "regions": regions,
        "grade_a": sum(1 for g in grades if g == "A"),
        "grade_b": sum(1 for g in grades if g == "B"),
        "grade_c": sum(1 for g in grades if g == "C"),
        "grade_d": sum(1 for g in grades if g == "D"),
        "risk_count": sum(1 for p in position_list if p.grade == "D"),
        "bull_count": sum(1 for p in position_list if p.overall_direction == "bull"),
        "bear_count": sum(1 for p in position_list if p.overall_direction == "bear"),
    }

    return PortfolioSummaryResponse(positions=position_list, summary=summary)


@router.get("/history", response_model=list[HistoryPoint])
async def portfolio_history(
    days: int = Query(default=90, ge=7, le=365),
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """Return daily portfolio value history for the past N days."""
    result = await db.execute(text("""
        WITH positions AS (
            SELECT ticker, buy_price, quantity, added_at::date AS buy_date
            FROM portfolio_positions
            WHERE user_id = :uid
        ),
        date_series AS (
            SELECT generate_series(
                CURRENT_DATE - :days * INTERVAL '1 day',
                CURRENT_DATE,
                '1 day'::interval
            )::date AS dt
        ),
        position_daily AS (
            SELECT
                ds.dt,
                p.ticker,
                p.buy_price,
                p.quantity,
                lc.close AS close_price
            FROM date_series ds
            CROSS JOIN positions p
            LEFT JOIN LATERAL (
                SELECT close FROM ohlcv
                WHERE ticker = p.ticker AND timeframe = 'D' AND time < ds.dt + 1
                ORDER BY time DESC LIMIT 1
            ) lc ON true
            WHERE ds.dt >= p.buy_date
        )
        SELECT
            dt,
            SUM(quantity * COALESCE(close_price, buy_price)) AS total_value,
            SUM(quantity * buy_price) AS total_invest
        FROM position_daily
        GROUP BY dt
        HAVING SUM(quantity * buy_price) > 0
        ORDER BY dt
    """), {"uid": user.id, "days": days})

    rows = result.fetchall()
    history = []
    for r in rows:
        total_value = float(r[1])
        total_invest = float(r[2])
        pnl = total_value - total_invest
        pnl_pct = (pnl / total_invest * 100) if total_invest > 0 else 0
        history.append(HistoryPoint(
            date=r[0].isoformat(),
            total_value=round(total_value, 0),
            total_invest=round(total_invest, 0),
            pnl=round(pnl, 0),
            pnl_pct=round(pnl_pct, 2),
        ))
    return history
