from datetime import datetime, timezone
from decimal import Decimal

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.analysis_result import WaveAnalysis
from app.models.ohlcv import OHLCV

router = APIRouter()


class WaveAnalysisResponse(BaseModel):
    ticker: str
    timeframe: str
    analyzed_at: datetime
    regime_score: float | None
    direction: str | None
    confidence: float | None
    sr_levels: dict | None

    model_config = {"from_attributes": True}


class WaveHierarchyResponse(BaseModel):
    ticker: str
    layers: list[WaveAnalysisResponse]
    alignment_score: float | None = None
    agreement_ratio: float | None = None
    overall_direction: str | None = None


TIMEFRAME_ORDER = ["M", "W", "D", "60m", "15m", "5m"]
TIMEFRAME_LABELS = {
    "M": "대세 흐름",
    "W": "중기 추세",
    "D": "매매 구간",
    "60m": "당일 흐름",
    "15m": "타이밍 포착",
    "5m": "정밀 진입",
}
TIMEFRAME_WEIGHTS = {"M": 0.40, "W": 0.35, "D": 0.25}


def calc_mtf_alignment(layers: list[WaveAnalysisResponse]) -> dict:
    scores = {}
    for layer in layers:
        if layer.timeframe in TIMEFRAME_WEIGHTS and layer.regime_score is not None:
            scores[layer.timeframe] = float(layer.regime_score)

    if not scores:
        return {"alignment_score": None, "agreement_ratio": None, "direction": None}

    weighted_sum = sum(TIMEFRAME_WEIGHTS.get(k, 0) * v for k, v in scores.items())
    signs = [1 if v > 0.1 else (-1 if v < -0.1 else 0) for v in scores.values()]
    agreement = sum(1 for s in signs if s == signs[0]) / len(signs) if signs else 0

    direction = "bull" if weighted_sum > 0.1 else ("bear" if weighted_sum < -0.1 else "neutral")
    return {"alignment_score": round(weighted_sum, 3), "agreement_ratio": round(agreement, 3), "direction": direction}


@router.get("/{ticker}", response_model=WaveHierarchyResponse)
async def get_wave_hierarchy(ticker: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(WaveAnalysis)
        .where(WaveAnalysis.ticker == ticker)
        .order_by(WaveAnalysis.analyzed_at.desc())
        .limit(len(TIMEFRAME_ORDER))
    )
    analyses = result.scalars().all()

    # Get latest per timeframe
    latest: dict[str, WaveAnalysis] = {}
    for a in analyses:
        if a.timeframe not in latest:
            latest[a.timeframe] = a

    layers = []
    for tf in TIMEFRAME_ORDER:
        if tf in latest:
            a = latest[tf]
            layers.append(WaveAnalysisResponse(
                ticker=a.ticker,
                timeframe=tf,
                analyzed_at=a.analyzed_at,
                regime_score=float(a.regime_score) if a.regime_score is not None else None,
                direction=a.direction,
                confidence=float(a.confidence) if a.confidence is not None else None,
                sr_levels=a.sr_levels,
            ))

    alignment = calc_mtf_alignment(layers)
    return WaveHierarchyResponse(
        ticker=ticker,
        layers=layers,
        alignment_score=alignment["alignment_score"],
        agreement_ratio=alignment["agreement_ratio"],
        overall_direction=alignment["direction"],
    )


class IntradayAnalysisResponse(BaseModel):
    ticker: str
    l4_momentum: WaveAnalysisResponse | None = None
    l4_detail: dict | None = None
    l5_timing: WaveAnalysisResponse | None = None
    l5_detail: dict | None = None
    l6_entry: WaveAnalysisResponse | None = None
    l6_detail: dict | None = None
    entry_signal: str | None = None  # "strong" / "moderate" / "weak" / "none"
    action: str | None = None  # "execute_buy" / "execute_sell" / "prepare" / "wait"


def _clamp(v: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, v))


async def _synthetic_intraday(ticker: str, db: AsyncSession) -> IntradayAnalysisResponse:
    """일봉 OHLCV를 이용한 L4/L5/L6 합성 분석 (분봉 데이터 없을 때 대체)."""
    result = await db.execute(
        select(OHLCV)
        .where(OHLCV.ticker == ticker, OHLCV.timeframe == "D")
        .order_by(OHLCV.time.desc())
        .limit(30)
    )
    rows = sorted(result.scalars().all(), key=lambda r: r.time)

    if len(rows) < 5:
        return IntradayAnalysisResponse(ticker=ticker)

    closes  = [float(r.close)  for r in rows]
    highs   = [float(r.high)   for r in rows]
    lows    = [float(r.low)    for r in rows]
    volumes = [float(r.volume) for r in rows]
    latest  = rows[-1]

    # ── L4 당일흐름 (60m momentum) ──────────────────────────────────────
    n = len(closes)
    gains  = [max(closes[i] - closes[i-1], 0) for i in range(1, n)]
    losses = [max(closes[i-1] - closes[i], 0) for i in range(1, n)]
    ag = sum(gains[-14:])  / min(14, len(gains))
    al = sum(losses[-14:]) / min(14, len(losses)) or 1e-10
    rsi_raw = 100 - 100 / (1 + ag / al)          # 0-100
    rsi_norm = (rsi_raw - 50) / 50                # -1 ~ +1

    avg_vol5 = sum(volumes[-6:-1]) / 5 if n >= 6 else sum(volumes[:-1]) / max(n - 1, 1)
    vol_ratio = volumes[-1] / max(avg_vol5, 1)

    ma20 = sum(closes[-min(20, n):]) / min(20, n)
    price_vs_ma = (closes[-1] - ma20) / ma20

    l4_score = _clamp(
        rsi_norm * 0.5
        + _clamp(price_vs_ma * 5) * 0.3
        + _clamp((vol_ratio - 1) * 0.4) * 0.2
    )
    l4_dir  = "bull" if l4_score > 0.1 else ("bear" if l4_score < -0.1 else "neutral")
    l4_conf = min(abs(l4_score) + 0.3, 1.0)

    # ── L5 타이밍포착 (15m squeeze / BB) ────────────────────────────────
    mean20 = ma20
    var20  = sum((c - mean20) ** 2 for c in closes[-min(20, n):]) / min(20, n)
    std20  = var20 ** 0.5
    bb_upper = mean20 + 2 * std20
    bb_lower = mean20 - 2 * std20
    bb_width = (bb_upper - bb_lower) / mean20 if mean20 else 0.05

    bb_pos = (closes[-1] - bb_lower) / max(bb_upper - bb_lower, 1e-10)  # 0~1
    squeeze = max(0.0, 0.05 - bb_width) * 20                            # 0 ~ wide

    recent_high = max(highs[-min(20, n):])
    recent_low  = min(lows[-min(20, n):])
    sr_distance = (closes[-1] - recent_low) / max(recent_high - recent_low, 1e-10)

    entry_prob  = (bb_pos if l4_dir == "bull" else 1 - bb_pos) * 0.6 + 0.2
    l5_bias     = (bb_pos - 0.5) * 0.8 * (1 if l4_dir == "bull" else -1)
    l5_score    = _clamp(l4_score * 0.6 + l5_bias)
    l5_dir      = "bull" if l5_score > 0.1 else ("bear" if l5_score < -0.1 else "neutral")
    l5_conf     = min(abs(l5_score) * 0.8 + 0.2, 1.0)

    # ── L6 정밀진입 (5m execution) ────────────────────────────────────────
    today_range   = float(latest.high) - float(latest.low)
    tick_momentum = ((float(latest.close) - float(latest.low)) / max(today_range, 1e-10)) * 2 - 1
    vol_imbalance = 1.0 if latest.close >= latest.open else -1.0
    today_candle  = (float(latest.close) - float(latest.open)) / float(latest.open) * 100

    l6_score    = _clamp(l5_score * 0.7 + tick_momentum * 0.3)
    l6_dir      = "bull" if l6_score > 0.1 else ("bear" if l6_score < -0.1 else "neutral")
    l6_conf     = min(abs(l6_score) * 0.9 + 0.1, 1.0)
    exec_score  = (l5_score * 0.5 + tick_momentum * 0.3 + vol_imbalance * 0.2 + 1) / 2

    # ── 진입 신호 & 액션 ─────────────────────────────────────────────────
    alignment = (l4_score + l5_score + l6_score) / 3
    if alignment > 0.4:
        entry_signal, action = "strong", "execute_buy"
    elif alignment > 0.2:
        entry_signal, action = "moderate", "prepare"
    elif alignment < -0.3:
        entry_signal, action = "moderate", "execute_sell"
    elif alignment > 0.0:
        entry_signal, action = "weak", "wait"
    else:
        entry_signal, action = "none", "wait"

    now = datetime.now(timezone.utc)

    def _mk(tf, score, direction, confidence):
        return WaveAnalysisResponse(
            ticker=ticker, timeframe=tf, analyzed_at=now,
            regime_score=round(score, 3),
            direction=direction,
            confidence=round(confidence, 3),
            sr_levels={},
        )

    return IntradayAnalysisResponse(
        ticker=ticker,
        l4_momentum=_mk("60m", l4_score, l4_dir, l4_conf),
        l4_detail={
            "vol_ratio": round(vol_ratio, 2),
            "rsi": round(rsi_raw / 100, 3),
            "ma20_distance": round(price_vs_ma * 100, 2),
            "source": "daily_derived",
        },
        l5_timing=_mk("15m", l5_score, l5_dir, l5_conf),
        l5_detail={
            "entry_probability": round(entry_prob, 3),
            "squeeze": round(squeeze, 3),
            "sr_distance": round(sr_distance, 3),
            "bb_width": round(bb_width * 100, 2),
            "source": "daily_derived",
        },
        l6_entry=_mk("5m", l6_score, l6_dir, l6_conf),
        l6_detail={
            "execute_score": round(exec_score, 3),
            "vol_imbalance": round(vol_imbalance, 1),
            "tick_momentum": round(tick_momentum, 3),
            "today_candle": round(today_candle, 2),
            "source": "daily_derived",
        },
        entry_signal=entry_signal,
        action=action,
    )


@router.get("/{ticker}/intraday", response_model=IntradayAnalysisResponse)
async def get_intraday_analysis(ticker: str, db: AsyncSession = Depends(get_db)):
    """L4/L5/L6 분석. 분봉 DB 데이터가 없으면 일봉 기반 합성 분석 반환."""
    result = await db.execute(
        select(WaveAnalysis)
        .where(WaveAnalysis.ticker == ticker, WaveAnalysis.timeframe.in_(["60m", "15m", "5m"]))
        .order_by(WaveAnalysis.analyzed_at.desc())
        .limit(3)
    )
    analyses = result.scalars().all()

    # 실제 분봉 데이터가 있으면 우선 사용
    if analyses:
        latest: dict[str, WaveAnalysis] = {}
        for a in analyses:
            if a.timeframe not in latest:
                latest[a.timeframe] = a

        def to_response(a):
            return WaveAnalysisResponse(
                ticker=a.ticker, timeframe=a.timeframe, analyzed_at=a.analyzed_at,
                regime_score=float(a.regime_score) if a.regime_score is not None else None,
                direction=a.direction,
                confidence=float(a.confidence) if a.confidence is not None else None,
                sr_levels=a.sr_levels,
            )

        l4, l5, l6 = latest.get("60m"), latest.get("15m"), latest.get("5m")
        l5_chain = (l5.chain_output or {}) if l5 else {}
        l6_chain = (l6.chain_output or {}) if l6 else {}

        return IntradayAnalysisResponse(
            ticker=ticker,
            l4_momentum=to_response(l4) if l4 else None,
            l4_detail=l4.chain_output if l4 else None,
            l5_timing=to_response(l5) if l5 else None,
            l5_detail=l5.chain_output if l5 else None,
            l6_entry=to_response(l6) if l6 else None,
            l6_detail=l6.chain_output if l6 else None,
            entry_signal=l5_chain.get("signal_strength", "none"),
            action=l6_chain.get("action", "wait"),
        )

    # 분봉 데이터 없으면 일봉 기반 합성 분석
    return await _synthetic_intraday(ticker, db)


@router.get("/{ticker}/history", response_model=list[WaveAnalysisResponse])
async def get_wave_history(
    ticker: str,
    timeframe: str = Query("D"),
    limit: int = Query(30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WaveAnalysis)
        .where(WaveAnalysis.ticker == ticker, WaveAnalysis.timeframe == timeframe)
        .order_by(WaveAnalysis.analyzed_at.desc())
        .limit(limit)
    )
    return result.scalars().all()


class WaveOscillatorPoint(BaseModel):
    time: str
    slow: float | None = None
    mid: float | None = None
    fast: float | None = None


class WaveOscillatorResponse(BaseModel):
    ticker: str
    timeframe: str
    slow_label: str
    mid_label: str
    fast_label: str
    points: list[WaveOscillatorPoint]


# Harmonic oscillator params: (cycle_period, smooth_period) per wave speed
_OSC_PARAMS: dict[str, dict] = {
    "M":   {"slow": (60, 12), "mid": (20, 6), "fast": (10, 3),
             "labels": ("초장기", "장기", "대세 흐름")},
    "W":   {"slow": (60, 12), "mid": (20, 6), "fast": (10, 3),
             "labels": ("대세 흐름", "중기 추세", "단기 추세")},
    "D":   {"slow": (60, 12), "mid": (20, 6), "fast": (10, 3),
             "labels": ("대세 흐름", "중기 추세", "매매 구간")},
    "60m": {"slow": (40, 10), "mid": (15, 5), "fast": (7, 3),
             "labels": ("중기 추세", "매매 구간", "당일 흐름")},
    "15m": {"slow": (30, 8), "mid": (12, 4), "fast": (5, 2),
             "labels": ("매매 구간", "당일 흐름", "타이밍 포착")},
    "5m":  {"slow": (20, 6), "mid": (8, 3), "fast": (4, 2),
             "labels": ("당일 흐름", "타이밍 포착", "정밀 진입")},
}


@router.get("/{ticker}/oscillator", response_model=WaveOscillatorResponse)
async def get_wave_oscillator(
    ticker: str,
    timeframe: str = Query("D"),
    limit: int = Query(200, ge=30, le=500),
    db: AsyncSession = Depends(get_db),
):
    """Compute rolling regime scores from OHLCV for wave oscillator.

    The three wave curves adapt to the selected chart timeframe:
      - slow: parent timeframe wave (big, slow oscillation)
      - mid:  current timeframe wave (medium)
      - fast: child timeframe wave (small, fast oscillation)
    """
    import numpy as np
    import pandas as pd

    params = _OSC_PARAMS.get(timeframe, _OSC_PARAMS["D"])
    labels = params["labels"]

    result = await db.execute(
        sa_text("""
            SELECT time, close FROM ohlcv
            WHERE ticker = :ticker AND timeframe = :tf
            ORDER BY time ASC
        """),
        {"ticker": ticker, "tf": timeframe},
    )
    rows = result.fetchall()

    if len(rows) < 30:
        return WaveOscillatorResponse(
            ticker=ticker, timeframe=timeframe,
            slow_label=labels[0], mid_label=labels[1], fast_label=labels[2],
            points=[],
        )

    times = [r[0].isoformat().split("T")[0] if hasattr(r[0], 'isoformat') else str(r[0]).split("T")[0] for r in rows]
    close = np.array([float(r[1]) for r in rows])

    def harmonic_oscillator(close_arr: np.ndarray, cycle_period: int, smooth_period: int) -> np.ndarray:
        """Ehlers band-pass harmonic oscillator — true sine-wave oscillation even in trends.

        Uses 2nd-order IIR band-pass filter (Ehlers Cyber Cycle) to extract
        the cyclical component at the given period, then normalizes via tanh.
        """
        n = len(close_arr)
        alpha = 2.0 / (cycle_period + 1)

        # Ehlers band-pass: high-pass (2nd diff) + low-pass (IIR)
        cycle = np.zeros(n)
        for i in range(2, n):
            hp = (1 - 0.5 * alpha) ** 2 * (close_arr[i] - 2 * close_arr[i - 1] + close_arr[i - 2])
            cycle[i] = hp + 2 * (1 - alpha) * cycle[i - 1] - (1 - alpha) ** 2 * cycle[i - 2]

        # Normalize by rolling amplitude
        series = pd.Series(cycle)
        roll_std = series.rolling(window=cycle_period, min_periods=max(cycle_period // 4, 2)).std()
        roll_std = roll_std.replace(0, 1e-10).ffill().bfill()
        normalized = series / roll_std

        # tanh for smooth bounded output + EMA smooth
        harmonic = np.tanh(normalized.values * 0.4)
        smoothed = pd.Series(harmonic).ewm(span=smooth_period, adjust=False).mean()
        return smoothed.values

    s_cycle, s_sm = params["slow"]
    m_cycle, m_sm = params["mid"]
    f_cycle, f_sm = params["fast"]

    s_scores = harmonic_oscillator(close, s_cycle, s_sm)
    m_scores = harmonic_oscillator(close, m_cycle, m_sm)
    f_scores = harmonic_oscillator(close, f_cycle, f_sm)

    start = max(0, len(times) - limit)
    points = []
    for i in range(start, len(times)):
        points.append(WaveOscillatorPoint(
            time=times[i],
            slow=round(float(s_scores[i]), 4),
            mid=round(float(m_scores[i]), 4),
            fast=round(float(f_scores[i]), 4),
        ))

    return WaveOscillatorResponse(
        ticker=ticker, timeframe=timeframe,
        slow_label=labels[0], mid_label=labels[1], fast_label=labels[2],
        points=points,
    )
