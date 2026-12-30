"""시나리오 시뮬레이션 API — ATR + Wave 파동 기반 가격 시나리오 생성."""
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.ohlcv import OHLCV
from app.models.analysis_result import WaveAnalysis

router = APIRouter()


class Scenario(BaseModel):
    type: str  # "optimistic" | "base" | "pessimistic"
    probability: float
    target_low: float
    target_high: float
    description: str
    conditions: list[str]


class ScenarioResponse(BaseModel):
    ticker: str
    current_price: float
    atr: float
    overall_direction: str
    scenarios: list[Scenario]


@router.get("/{ticker}", response_model=ScenarioResponse)
async def get_scenarios(
    ticker: str,
    timeframe: str = Query("D", description="기준 타임프레임"),
    db: AsyncSession = Depends(get_db),
):
    # 최근 OHLCV 데이터 조회
    result = await db.execute(
        select(OHLCV)
        .where(OHLCV.ticker == ticker, OHLCV.timeframe == timeframe)
        .order_by(OHLCV.time.desc())
        .limit(20)
    )
    rows = result.scalars().all()

    if not rows:
        raise HTTPException(status_code=404, detail="OHLCV 데이터가 없습니다. 백필을 먼저 실행하세요.")

    rows = sorted(rows, key=lambda r: r.time)
    current_price = float(rows[-1].close)

    # ATR 계산 (14봉 평균 고저폭)
    recent = rows[-14:] if len(rows) >= 14 else rows
    atr = sum(float(r.high) - float(r.low) for r in recent) / len(recent)

    # 파동 분석 결과로 전체 방향 판단
    wave_result = await db.execute(
        select(WaveAnalysis)
        .where(WaveAnalysis.ticker == ticker)
        .order_by(WaveAnalysis.analyzed_at.desc())
        .limit(6)
    )
    waves = wave_result.scalars().all()

    overall_direction = "neutral"
    if waves:
        bull = sum(1 for w in waves if w.direction == "bull")
        bear = sum(1 for w in waves if w.direction == "bear")
        if bull > bear:
            overall_direction = "bull"
        elif bear > bull:
            overall_direction = "bear"

    # 시나리오 생성
    bull_bias = overall_direction == "bull"
    bear_bias = overall_direction == "bear"

    scenarios = [
        Scenario(
            type="optimistic",
            probability=0.35 if bull_bias else 0.20,
            target_low=round(current_price + atr * 1.5),
            target_high=round(current_price + atr * 3.0),
            description="주봉 저항선 돌파 시 상승 추세 가속",
            conditions=["외국인 순매수 전환", "업종 강세 지속", "거래량 증가"],
        ),
        Scenario(
            type="base",
            probability=0.45,
            target_low=round(current_price - atr * 1.0),
            target_high=round(current_price + atr * 1.0),
            description="현재 박스권 유지 — 단기 횡보 예상",
            conditions=["기존 지지/저항선 유지", "수급 중립"],
        ),
        Scenario(
            type="pessimistic",
            probability=0.35 if bear_bias else 0.20,
            target_low=round(current_price - atr * 3.0),
            target_high=round(current_price - atr * 1.5),
            description="주봉 지지선 이탈 시 추가 하락",
            conditions=["외국인 매도 지속", "업종 약세 전환", "거래량 감소"],
        ),
    ]

    return ScenarioResponse(
        ticker=ticker,
        current_price=current_price,
        atr=round(atr, 2),
        overall_direction=overall_direction,
        scenarios=scenarios,
    )
