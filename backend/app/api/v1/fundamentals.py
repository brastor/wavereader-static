"""Fundamental analysis API — screener + per-stock detail + annual (A/E) summary."""

from datetime import date, datetime
from pydantic import BaseModel
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

router = APIRouter()


class FundamentalRow(BaseModel):
    ticker: str
    name: str
    name_en: str | None
    market: str
    sector: str | None
    current_price: float | None
    market_cap: int | None
    per: float | None
    pbr: float | None
    psr: float | None
    eps: float | None
    bps: float | None
    dps: float | None
    dividend_yield: float | None
    roe: float | None
    roa: float | None
    operating_margin: float | None
    debt_ratio: float | None
    current_ratio: float | None
    reserve_ratio: float | None
    revenue: int | None
    operating_profit: int | None
    net_income: int | None
    ex_dividend_date: str | None
    last_dividend_date: str | None
    next_dividend_date: str | None
    last_dividend_value: float | None
    payout_ratio: float | None
    dividend_frequency: str | None


class FundamentalScreenerResponse(BaseModel):
    stocks: list[FundamentalRow]
    summary: dict
    has_more: bool = False


@router.get("/screener", response_model=FundamentalScreenerResponse)
async def fundamental_screener(
    limit: int = Query(50, ge=1, le=5000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """Get latest fundamental data for all stocks, with optional pagination."""

    # Summary stats via aggregate query (fast single-row result, always accurate)
    agg = (await db.execute(text("""
        WITH latest_fund AS (
            SELECT DISTINCT ON (ticker) *
            FROM fundamentals
            ORDER BY ticker, date DESC
        )
        SELECT
            COUNT(*) AS total,
            AVG(NULLIF(CASE WHEN per  > 0 THEN per  END, 0)) AS avg_per,
            AVG(NULLIF(CASE WHEN pbr  > 0 THEN pbr  END, 0)) AS avg_pbr,
            AVG(NULLIF(CASE WHEN dividend_yield > 0 THEN dividend_yield END, 0)) AS avg_div_yield,
            SUM(CASE WHEN per  > 0 AND per  < 10 THEN 1 ELSE 0 END) AS low_per_count,
            SUM(CASE WHEN pbr  > 0 AND pbr  < 1  THEN 1 ELSE 0 END) AS low_pbr_count,
            SUM(CASE WHEN dividend_yield >= 3      THEN 1 ELSE 0 END) AS high_div_count
        FROM stocks s
        INNER JOIN latest_fund f ON s.ticker = f.ticker
        WHERE s.is_active = true
    """))).fetchone()

    summary = {
        "total": int(agg[0]) if agg[0] else 0,
        "avg_per": round(float(agg[1]), 1) if agg[1] else None,
        "avg_pbr": round(float(agg[2]), 2) if agg[2] else None,
        "avg_div_yield": round(float(agg[3]), 2) if agg[3] else None,
        "low_per_count": int(agg[4]) if agg[4] else 0,
        "low_pbr_count": int(agg[5]) if agg[5] else 0,
        "high_div_count": int(agg[6]) if agg[6] else 0,
    }
    total = summary["total"]

    # Paginated stocks query
    result = await db.execute(text("""
        WITH latest_fund AS (
            SELECT DISTINCT ON (ticker) *
            FROM fundamentals
            ORDER BY ticker, date DESC
        ),
        latest_price AS (
            SELECT DISTINCT ON (ticker) ticker, close as current_price
            FROM ohlcv WHERE timeframe = 'D'
            ORDER BY ticker, time DESC
        )
        SELECT
            s.ticker, s.name, s.name_en, s.market, s.sector,
            lp.current_price,
            f.market_cap, f.per, f.pbr, f.psr,
            f.eps, f.bps, f.dps, f.dividend_yield,
            f.roe, f.roa, f.operating_margin,
            f.debt_ratio, f.current_ratio, f.reserve_ratio,
            f.revenue, f.operating_profit, f.net_income,
            f.ex_dividend_date, f.last_dividend_date, f.next_dividend_date,
            f.last_dividend_value, f.payout_ratio, f.dividend_frequency
        FROM stocks s
        INNER JOIN latest_fund f ON s.ticker = f.ticker
        LEFT JOIN latest_price lp ON s.ticker = lp.ticker
        WHERE s.is_active = true
        ORDER BY s.ticker
        LIMIT :limit OFFSET :offset
    """), {"limit": limit, "offset": offset})
    rows = result.fetchall()

    stocks = []
    for r in rows:
        stocks.append(FundamentalRow(
            ticker=r[0], name=r[1], name_en=r[2], market=r[3], sector=r[4],
            current_price=float(r[5]) if r[5] else None,
            market_cap=int(r[6]) if r[6] else None,
            per=float(r[7]) if r[7] else None,
            pbr=float(r[8]) if r[8] else None,
            psr=float(r[9]) if r[9] else None,
            eps=float(r[10]) if r[10] else None,
            bps=float(r[11]) if r[11] else None,
            dps=float(r[12]) if r[12] else None,
            dividend_yield=float(r[13]) if r[13] else None,
            roe=float(r[14]) if r[14] else None,
            roa=float(r[15]) if r[15] else None,
            operating_margin=float(r[16]) if r[16] else None,
            debt_ratio=float(r[17]) if r[17] else None,
            current_ratio=float(r[18]) if r[18] else None,
            reserve_ratio=float(r[19]) if r[19] else None,
            revenue=int(r[20]) if r[20] else None,
            operating_profit=int(r[21]) if r[21] else None,
            net_income=int(r[22]) if r[22] else None,
            ex_dividend_date=r[23].isoformat() if r[23] else None,
            last_dividend_date=r[24].isoformat() if r[24] else None,
            next_dividend_date=r[25].isoformat() if r[25] else None,
            last_dividend_value=float(r[26]) if r[26] else None,
            payout_ratio=float(r[27]) if r[27] else None,
            dividend_frequency=r[28],
        ))

    return FundamentalScreenerResponse(stocks=stocks, summary=summary, has_more=(offset + limit < total))


class FundamentalHistoryPoint(BaseModel):
    date: str
    per: float | None
    pbr: float | None
    eps: float | None
    dividend_yield: float | None
    market_cap: int | None


@router.get("/{ticker}", response_model=list[FundamentalHistoryPoint])
async def get_fundamental_history(
    ticker: str,
    limit: int = Query(60, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    """Get fundamental history for a single stock."""
    result = await db.execute(text("""
        SELECT date, per, pbr, eps, dividend_yield, market_cap
        FROM fundamentals
        WHERE ticker = :ticker
        ORDER BY date DESC
        LIMIT :limit
    """), {"ticker": ticker, "limit": limit})
    rows = result.fetchall()

    return [
        FundamentalHistoryPoint(
            date=r[0].isoformat(),
            per=float(r[1]) if r[1] else None,
            pbr=float(r[2]) if r[2] else None,
            eps=float(r[3]) if r[3] else None,
            dividend_yield=float(r[4]) if r[4] else None,
            market_cap=int(r[5]) if r[5] else None,
        )
        for r in rows
    ]


# ── 연간 실적/추정 (A/E) ──────────────────────────────────────────────────────

class AnnualFundamentalRow(BaseModel):
    ticker:           str
    fiscal_year:      int
    fiscal_month:     int
    period_type:      str          # 'A' or 'E'
    revenue:          int | None   # FnGuide: 억원 / DART: 원
    operating_profit: int | None
    net_income:       int | None
    total_assets:     int | None
    total_equity:     int | None
    total_liabilities:int | None
    eps:              float | None
    bps:              float | None
    dps:              float | None
    per:              float | None
    pbr:              float | None
    psr:              float | None
    roe:              float | None
    roa:              float | None
    operating_margin: float | None
    debt_ratio:       float | None
    dividend_yield:   float | None
    source:           str


@router.get("/{ticker}/annual", response_model=list[AnnualFundamentalRow])
async def get_annual_fundamentals(
    ticker: str,
    db: AsyncSession = Depends(get_db),
):
    """연간 실적(A) + 컨센서스 추정(E) 조회.

    예시 응답:
        fiscal_year=2023, period_type='A' → 확정 실적
        fiscal_year=2025, period_type='E' → 애널리스트 추정치
    """
    result = await db.execute(
        text("""
            SELECT
                ticker, fiscal_year, fiscal_month, period_type,
                revenue, operating_profit, net_income,
                total_assets, total_equity, total_liabilities,
                eps, bps, dps,
                per, pbr, psr,
                roe, roa, operating_margin,
                debt_ratio, dividend_yield,
                source
            FROM annual_fundamentals
            WHERE ticker = :ticker
            ORDER BY fiscal_year ASC, period_type ASC
        """),
        {"ticker": ticker},
    )
    rows = result.fetchall()

    def _f(v) -> float | None:
        return float(v) if v is not None else None

    def _i(v) -> int | None:
        return int(v) if v is not None else None

    return [
        AnnualFundamentalRow(
            ticker=r[0],
            fiscal_year=r[1],
            fiscal_month=r[2],
            period_type=r[3],
            revenue=_i(r[4]),
            operating_profit=_i(r[5]),
            net_income=_i(r[6]),
            total_assets=_i(r[7]),
            total_equity=_i(r[8]),
            total_liabilities=_i(r[9]),
            eps=_f(r[10]),
            bps=_f(r[11]),
            dps=_f(r[12]),
            per=_f(r[13]),
            pbr=_f(r[14]),
            psr=_f(r[15]),
            roe=_f(r[16]),
            roa=_f(r[17]),
            operating_margin=_f(r[18]),
            debt_ratio=_f(r[19]),
            dividend_yield=_f(r[20]),
            source=r[21],
        )
        for r in rows
    ]
