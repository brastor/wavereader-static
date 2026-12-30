"""Dashboard summary endpoint - aggregates wave + grade + price for all analyzed stocks."""

from datetime import datetime
from pydantic import BaseModel
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

router = APIRouter()


class WaveLayerSummary(BaseModel):
    timeframe: str
    regime_score: float
    direction: str


class StockSummary(BaseModel):
    ticker: str
    name: str
    name_en: str | None
    market: str
    sector: str | None
    current_price: float | None
    prev_close: float | None
    grade: str | None
    grade_explanation: str | None
    tb_probability: float | None
    overall_direction: str | None
    alignment_score: float | None
    agreement_ratio: float | None
    layers: list[WaveLayerSummary]
    entry_signal: str | None  # from L5 chain_output
    action: str | None  # from L6 chain_output


class DashboardResponse(BaseModel):
    stocks: list[StockSummary]
    summary: dict
    has_more: bool = False


import json

from app.config import settings

# 일일 배치(일일 추론) 데이터라 전 사용자 동일 결과 → Redis 공유 캐시.
# 워커 4개가 한 번의 집계 결과를 공유해, 30분에 한 번만 무거운 쿼리를 실행.
_REDIS_KEY = "dashboard:summary:full:v1"
_REDIS_TTL = 1800   # Redis 보존(30분). 주기 워밍 태스크가 10분마다 갱신 → 사실상 항상 워밍됨
_LOCAL_TTL = 300    # 워커 인프로세스 파싱 캐시(5분) — Redis 갱신을 빨리 반영
_redis_client = None


def _redis():
    global _redis_client
    if _redis_client is None:
        from redis.asyncio import from_url
        _redis_client = from_url(settings.REDIS_URL, decode_responses=True)
    return _redis_client


# 워커 내 파싱 결과 캐시(파싱 비용 회피). Redis는 워커 간 공유 + 재계산 1회 보장.
_local: dict = {"full": None, "ts": 0.0}


async def _get_full(db: AsyncSession) -> dict:
    import time as _t
    now = _t.monotonic()
    if _local["full"] is not None and (now - _local["ts"]) < _LOCAL_TTL:
        return _local["full"]

    full = None
    try:
        cached = await _redis().get(_REDIS_KEY)
        if cached:
            full = json.loads(cached)
    except Exception:
        full = None

    if full is None:
        stock_list, summary = await _compute_summary(db)
        full = {"stocks": [s.model_dump() for s in stock_list], "summary": summary}
        try:
            await _redis().set(_REDIS_KEY, json.dumps(full, default=str), ex=_REDIS_TTL)
        except Exception:
            pass

    _local["full"] = full
    _local["ts"] = now
    return full


async def warm_cache() -> int:
    """캐시 워밍 — 주기 Celery 태스크가 호출. 자체 엔진/Redis로 무거운 집계를 미리 Redis에 저장.

    (Celery 워커는 sync + asyncio.run 마다 새 이벤트루프 → 모듈 전역 엔진/Redis 재사용 시
     loop 바인딩 충돌. 매 호출 자체 리소스를 만들고 정리한다.)
    """
    from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
    from redis.asyncio import from_url

    engine = create_async_engine(settings.DATABASE_URL)
    try:
        Session = async_sessionmaker(engine)
        async with Session() as db:
            stock_list, summary = await _compute_summary(db)
    finally:
        await engine.dispose()

    full = {"stocks": [s.model_dump() for s in stock_list], "summary": summary}
    r = from_url(settings.REDIS_URL, decode_responses=True)
    try:
        await r.set(_REDIS_KEY, json.dumps(full, default=str), ex=_REDIS_TTL)
    finally:
        await r.aclose()
    return len(stock_list)


async def _compute_summary(db: AsyncSession):
    """전 분석종목의 wave/grade/price 집계 (무거움 — 캐시 대상)."""
    # Get all stocks that have wave analysis data
    result = await db.execute(text("""
        WITH latest_waves AS (
            SELECT DISTINCT ON (ticker, timeframe)
                ticker, timeframe, regime_score, direction, confidence, chain_output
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
            SELECT DISTINCT ON (ticker)
                ticker, close as current_price
            FROM ohlcv
            WHERE timeframe = 'D'
            ORDER BY ticker, time DESC
        ),
        prev_prices AS (
            SELECT ticker, close as prev_close FROM (
                SELECT ticker, close, ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY time DESC) as rn
                FROM ohlcv WHERE timeframe = 'D'
            ) sub WHERE rn = 2
        )
        SELECT
            s.ticker, s.name, s.name_en, s.market, s.sector,
            lp.current_price,
            pp.prev_close,
            lg.grade, lg.explanation, lg.tb_probability,
            lw.timeframe, lw.regime_score, lw.direction, lw.confidence, lw.chain_output
        FROM stocks s
        INNER JOIN latest_waves lw ON s.ticker = lw.ticker
        LEFT JOIN latest_grades lg ON s.ticker = lg.ticker
        LEFT JOIN latest_prices lp ON s.ticker = lp.ticker
        LEFT JOIN prev_prices pp ON s.ticker = pp.ticker
        WHERE s.is_active = true
        ORDER BY s.ticker,
            CASE lw.timeframe
                WHEN 'M' THEN 1 WHEN 'W' THEN 2 WHEN 'D' THEN 3
                WHEN '60m' THEN 4 WHEN '15m' THEN 5 WHEN '5m' THEN 6
            END
    """))
    rows = result.fetchall()

    # Group by ticker
    stocks_map: dict[str, StockSummary] = {}
    for row in rows:
        ticker = row[0]
        if ticker not in stocks_map:
            stocks_map[ticker] = StockSummary(
                ticker=ticker,
                name=row[1],
                name_en=row[2],
                market=row[3],
                sector=row[4],
                current_price=float(row[5]) if row[5] else None,
                prev_close=float(row[6]) if row[6] else None,
                grade=row[7],
                grade_explanation=row[8],
                tb_probability=float(row[9]) if row[9] else None,
                overall_direction=None,
                alignment_score=None,
                agreement_ratio=None,
                layers=[],
                entry_signal=None,
                action=None,
            )

        tf = row[10]
        score = float(row[11]) if row[11] is not None else 0
        direction = row[12] or "neutral"
        chain_output = row[14]

        stocks_map[ticker].layers.append(WaveLayerSummary(
            timeframe=tf,
            regime_score=score,
            direction=direction,
        ))

        # Extract intraday signals from chain_output
        if tf == "15m" and chain_output and isinstance(chain_output, dict):
            stocks_map[ticker].entry_signal = chain_output.get("signal_strength")
        if tf == "5m" and chain_output and isinstance(chain_output, dict):
            stocks_map[ticker].action = chain_output.get("action")

    # Calculate MTF alignment for each stock
    WEIGHTS = {"M": 0.40, "W": 0.35, "D": 0.25}
    for stock in stocks_map.values():
        scores = {}
        for layer in stock.layers:
            if layer.timeframe in WEIGHTS:
                scores[layer.timeframe] = layer.regime_score

        if scores:
            weighted = sum(WEIGHTS.get(k, 0) * v for k, v in scores.items())
            signs = [1 if v > 0.1 else (-1 if v < -0.1 else 0) for v in scores.values()]
            agreement = sum(1 for s in signs if s == signs[0]) / len(signs) if signs else 0
            stock.alignment_score = round(weighted, 3)
            stock.agreement_ratio = round(agreement, 3)
            stock.overall_direction = "bull" if weighted > 0.1 else ("bear" if weighted < -0.1 else "neutral")

    stock_list = sorted(stocks_map.values(), key=lambda s: s.ticker)

    # Build summary stats from full list (always accurate)
    grades = [s.grade for s in stock_list if s.grade]
    summary = {
        "total_analyzed": len(stock_list),
        "grade_a": sum(1 for g in grades if g == "A"),
        "grade_b": sum(1 for g in grades if g == "B"),
        "grade_c": sum(1 for g in grades if g == "C"),
        "grade_d": sum(1 for g in grades if g == "D"),
        "bull_count": sum(1 for s in stock_list if s.overall_direction == "bull"),
        "bear_count": sum(1 for s in stock_list if s.overall_direction == "bear"),
        "neutral_count": sum(1 for s in stock_list if s.overall_direction == "neutral"),
    }

    return stock_list, summary


@router.get("/summary", response_model=DashboardResponse)
async def get_dashboard_summary(
    limit: int = Query(50, ge=1, le=5000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """Dashboard summary — Redis 공유 + 인프로세스 파싱 캐시로 즉시 응답."""
    full = await _get_full(db)
    stocks_all = full["stocks"]
    summary = full["summary"]
    total = len(stocks_all)
    page = stocks_all[offset: offset + limit]
    return DashboardResponse(stocks=page, summary=summary, has_more=(offset + limit < total))
