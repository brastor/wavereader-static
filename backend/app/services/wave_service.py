"""Wave analysis service - orchestrates chain inference across timeframes."""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.analysis_result import WaveAnalysis


async def get_latest_wave(db: AsyncSession, ticker: str, timeframe: str) -> WaveAnalysis | None:
    result = await db.execute(
        select(WaveAnalysis)
        .where(WaveAnalysis.ticker == ticker, WaveAnalysis.timeframe == timeframe)
        .order_by(WaveAnalysis.analyzed_at.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def save_wave_analysis(
    db: AsyncSession,
    ticker: str,
    timeframe: str,
    regime_score: float,
    direction: str,
    confidence: float,
    sr_levels: dict | None = None,
    chain_output: dict | None = None,
) -> WaveAnalysis:
    analysis = WaveAnalysis(
        ticker=ticker,
        timeframe=timeframe,
        analyzed_at=datetime.now(timezone.utc),
        regime_score=regime_score,
        direction=direction,
        confidence=confidence,
        sr_levels=sr_levels,
        chain_output=chain_output,
    )
    db.add(analysis)
    await db.commit()
    await db.refresh(analysis)
    return analysis
