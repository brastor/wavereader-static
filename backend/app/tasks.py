"""Celery tasks for scheduled data collection and model inference."""

import logging
from datetime import datetime, timedelta

from app.celery_app import celery

logger = logging.getLogger(__name__)


def _save_naver_ohlcv(engine, ticker: str, daily_rows: list[dict]) -> int:
    """네이버 일별 OHLCV → D/W/M 집계 후 ohlcv upsert. 저장 행 수 반환.

    50일 윈도우를 받아 주봉(W-FRI)/월봉(ME)을 재집계하므로 현재 주/월의 진행
    중 봉도 매일 갱신된다. 과거 완성 봉은 기존 값을 그대로 덮어쓴다(idempotent).
    """
    import pandas as pd
    from sqlalchemy import text

    if not daily_rows:
        return 0

    df = pd.DataFrame(daily_rows)
    df["time"] = pd.to_datetime(df["date"], format="%Y%m%d")
    df = df.sort_values("time")

    def _rows(frame, timeframe):
        out = []
        for r in frame.itertuples():
            out.append({
                "time": r.time, "ticker": ticker, "timeframe": timeframe,
                "open": float(r.open), "high": float(r.high), "low": float(r.low),
                "close": float(r.close), "volume": int(r.volume),
            })
        return out

    rows_d = _rows(df, "D")

    idx = df.set_index("time")[["open", "high", "low", "close", "volume"]]
    agg = {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
    df_w = idx.resample("W-FRI").agg(agg).dropna().reset_index()
    df_m = idx.resample("ME").agg(agg).dropna().reset_index()
    rows_w = _rows(df_w, "W")
    rows_m = _rows(df_m, "M")

    upsert = text("""
        INSERT INTO ohlcv (time, ticker, timeframe, open, high, low, close, volume)
        VALUES (:time, :ticker, :timeframe, :open, :high, :low, :close, :volume)
        ON CONFLICT (time, ticker, timeframe) DO UPDATE SET
            open   = EXCLUDED.open,
            high   = EXCLUDED.high,
            low    = EXCLUDED.low,
            close  = EXCLUDED.close,
            volume = EXCLUDED.volume
    """)

    n = 0
    with engine.begin() as conn:
        for rows in (rows_d, rows_w, rows_m):
            if rows:
                conn.execute(upsert, rows)
                n += len(rows)
    return n


@celery.task(
    name="app.tasks.collect_daily_data",
    autoretry_for=(Exception,),
    max_retries=3,
    default_retry_delay=300,
    retry_backoff=False,
)
def collect_daily_data():
    """Collect daily OHLCV + fundamental data for all active KRX stocks after market close."""
    from sqlalchemy import create_engine, text
    from app.config import settings
    from datetime import timezone as _tz

    engine = create_engine(settings.DATABASE_SYNC_URL)

    with engine.connect() as conn:
        result = conn.execute(text("SELECT ticker FROM stocks WHERE is_active = true"))
        tickers = [r[0] for r in result]

    logger.info(f"Collecting daily data for {len(tickers)} stocks")

    success, failed = 0, 0
    # KST(UTC+9) 기준 날짜 — 컨테이너는 UTC로 동작하므로 명시적 변환
    _KST = _tz(timedelta(hours=9))
    now_kst = datetime.now(_KST)
    today = now_kst.strftime("%Y-%m-%d")
    yesterday = (now_kst - timedelta(days=5)).strftime("%Y-%m-%d")
    today_yyyymmdd = now_kst.strftime("%Y%m%d")

    # KRX 로그인이 살아있을 때만 pykrx를 호출한다. 로그인이 만료되면 pykrx는
    # 예외 대신 호출마다 재시도(약 2.2초)를 반복하므로, 그대로 두면 종목 수만큼
    # 비용이 누적된다(2,700종목 기준 1.7시간 + 로그 수만 줄).
    krx_auth_ok = _krx_auth_available()
    if not krx_auth_ok:
        logger.warning(
            "KRX 로그인 불가 — pykrx PER/PBR 수집을 건너뛴다. KRX_ID/KRX_PW 확인 필요. "
            "값은 아래 _compute_kr_fundamentals_from_annual이 보완한다."
        )
    empty_streak = 0

    for ticker in tickers:
        try:
            from data_pipeline.collectors.krx_collector import collect_daily_ohlcv
            df = collect_daily_ohlcv(ticker, yesterday, today)
            if not df.empty:
                _save_daily_ohlcv(engine, df)

            # pykrx PER/PBR/EPS 수집 (KRX 공식 지표 — yfinance보다 정확)
            if krx_auth_ok:
                if _save_daily_fundamentals(engine, ticker, today_yyyymmdd, today):
                    empty_streak = 0
                else:
                    # 세션이 루프 도중 끊긴 경우도 같은 비용을 내므로 여기서 끊는다
                    empty_streak += 1
                    if empty_streak >= _KRX_EMPTY_STREAK_LIMIT:
                        krx_auth_ok = False
                        logger.warning(
                            "pykrx 응답이 %d종목 연속 비어 있어 남은 종목의 수집을 중단한다.",
                            empty_streak,
                        )
            success += 1
        except Exception as e:
            logger.error(f"Failed {ticker}: {e}")
            failed += 1

    logger.info(f"Daily collection done: {success} success, {failed} failed")

    # ── KRX 주봉·월봉 집계 (일봉 수집 후 즉시 실행) ──────────────────
    try:
        wm = _aggregate_krx_weekly_monthly(engine, tickers, days_back=90)
        logger.info("KRX W/M: weekly=%d monthly=%d", wm["weekly"], wm["monthly"])
    except Exception as e:
        logger.error("KRX W/M aggregation failed: %s", e)

    # annual_fundamentals(EPS/BPS) + 당일 종가로 KR 종목 PER/PBR 재계산
    # pykrx가 KRX 로그인 없이 동작하지 않으므로 연간 데이터에서 직접 산출한다.
    try:
        kr_updated = _compute_kr_fundamentals_from_annual(engine, today)
        logger.info(f"KR PER/PBR recomputed for {kr_updated} stocks")
    except Exception as e:
        logger.error(f"KR PER/PBR recompute failed: {e}")

    return {"success": success, "failed": failed, "total": len(tickers)}


def _compute_kr_fundamentals_from_annual(engine, date_iso: str) -> int:
    """annual_fundamentals의 최신 EPS/BPS + 당일 종가로 KR 종목 PER/PBR을 계산해 저장.

    pykrx KRX 로그인 없이 동작하지 않으므로, 네이버+DART 기반 연간 실적에서
    PER = 종가 / EPS, PBR = 종가 / BPS 를 직접 산출한다.
    기존 fundamentals 행이 있으면 null 필드만 채운다(COALESCE).
    """
    from sqlalchemy import text

    with engine.connect() as conn:
        result = conn.execute(text("""
            WITH latest_annual AS (
                SELECT DISTINCT ON (af.ticker)
                    af.ticker,
                    af.eps,
                    af.bps,
                    af.roe,
                    af.roa,
                    af.operating_margin,
                    af.debt_ratio,
                    af.dividend_yield,
                    af.dps
                FROM annual_fundamentals af
                JOIN stocks s ON s.ticker = af.ticker
                WHERE af.period_type = 'A'
                  AND s.market IN ('KOSPI', 'KOSDAQ')
                  AND s.is_active = true
                ORDER BY af.ticker, af.fiscal_year DESC
            ),
            latest_price AS (
                SELECT DISTINCT ON (ticker)
                    ticker,
                    close
                FROM ohlcv
                WHERE timeframe = 'D'
                ORDER BY ticker, time DESC
            )
            INSERT INTO fundamentals (
                date, ticker, per, pbr, eps, bps, dps,
                dividend_yield, roe, roa, operating_margin, debt_ratio
            )
            SELECT
                :date,
                la.ticker,
                CASE WHEN la.eps > 0 AND lp.close IS NOT NULL
                     THEN ROUND(lp.close / la.eps, 2) END,
                CASE WHEN la.bps > 0 AND lp.close IS NOT NULL
                     THEN ROUND(lp.close / la.bps, 2) END,
                la.eps,
                la.bps,
                la.dps,
                la.dividend_yield,
                la.roe,
                la.roa,
                la.operating_margin,
                la.debt_ratio
            FROM latest_annual la
            LEFT JOIN latest_price lp ON lp.ticker = la.ticker
            WHERE la.eps IS NOT NULL OR la.bps IS NOT NULL
            ON CONFLICT (date, ticker) DO UPDATE SET
                per              = COALESCE(fundamentals.per,              EXCLUDED.per),
                pbr              = COALESCE(fundamentals.pbr,              EXCLUDED.pbr),
                eps              = COALESCE(fundamentals.eps,              EXCLUDED.eps),
                bps              = COALESCE(fundamentals.bps,              EXCLUDED.bps),
                dps              = COALESCE(fundamentals.dps,              EXCLUDED.dps),
                dividend_yield   = COALESCE(fundamentals.dividend_yield,   EXCLUDED.dividend_yield),
                roe              = COALESCE(fundamentals.roe,              EXCLUDED.roe),
                roa              = COALESCE(fundamentals.roa,              EXCLUDED.roa),
                operating_margin = COALESCE(fundamentals.operating_margin, EXCLUDED.operating_margin),
                debt_ratio       = COALESCE(fundamentals.debt_ratio,       EXCLUDED.debt_ratio)
        """), {"date": date_iso})
        conn.commit()
        return result.rowcount


# pykrx 응답이 이만큼 연속으로 비면 로그인이 끊긴 것으로 보고 남은 종목을 건너뛴다
_KRX_EMPTY_STREAK_LIMIT = 30


def _krx_auth_available() -> bool:
    """KRX 로그인 세션이 유효한지 루프 진입 전에 한 번만 확인한다.

    pykrx는 로그인이 만료돼도 예외를 던지지 않고 빈 응답을 돌려주므로, 종목
    루프에서 그대로 호출하면 실패 비용이 종목 수만큼 누적된다. 여기서 걸러낸다.
    pykrx 내부 구조가 바뀌어 확인 자체가 불가능하면 True를 반환하고, 실제 차단은
    호출부의 연속 실패 카운터에 맡긴다 (수집을 통째로 잃지 않기 위함).
    """
    try:
        from pykrx.website.comm.auth import get_auth_session
    except Exception as e:
        logger.warning("KRX 로그인 상태를 확인할 수 없다 (%s) — 일단 수집을 시도한다.", e)
        return True

    try:
        session = get_auth_session()
    except Exception as e:
        logger.warning("KRX 로그인 시도 실패: %s", e)
        return False

    return bool(session and session.is_valid())


def _save_daily_fundamentals(engine, ticker: str, date_yyyymmdd: str, date_iso: str) -> bool:
    """pykrx에서 당일 PER/PBR/EPS/BPS/배당수익률을 수집해 fundamentals 테이블에 저장.

    pykrx 수집 실패 시 기존 값 유지 (COALESCE). KRX 로그인 없이는 빈 응답이
    오므로 실패해도 _compute_kr_fundamentals_from_annual이 값을 보완한다.

    Returns:
        데이터를 받아 저장했으면 True, 빈 응답이면 False.
    """
    from sqlalchemy import text
    from data_pipeline.collectors.fundamental_collector import collect_fundamentals

    df = collect_fundamentals(ticker, date_yyyymmdd, date_yyyymmdd)
    if df.empty:
        return False

    row = df.iloc[-1]

    def _safe(val):
        try:
            import math
            return None if val is None or (isinstance(val, float) and math.isnan(val)) else float(val)
        except (TypeError, ValueError):
            return None

    per = _safe(row.get("per"))
    pbr = _safe(row.get("pbr"))
    eps = _safe(row.get("eps"))
    bps = _safe(row.get("bps"))
    div = _safe(row.get("dividend_yield"))

    # 0 값은 미제공으로 처리 (pykrx는 데이터 없으면 0 반환)
    per = per if per and per > 0 else None
    pbr = pbr if pbr and pbr > 0 else None

    with engine.connect() as conn:
        conn.execute(text("""
            INSERT INTO fundamentals (date, ticker, per, pbr, eps, bps, dividend_yield)
            VALUES (:date, :ticker, :per, :pbr, :eps, :bps, :div)
            ON CONFLICT (date, ticker) DO UPDATE SET
                per            = COALESCE(EXCLUDED.per,            fundamentals.per),
                pbr            = COALESCE(EXCLUDED.pbr,            fundamentals.pbr),
                eps            = COALESCE(EXCLUDED.eps,            fundamentals.eps),
                bps            = COALESCE(EXCLUDED.bps,            fundamentals.bps),
                dividend_yield = COALESCE(EXCLUDED.dividend_yield, fundamentals.dividend_yield)
        """), {"date": date_iso, "ticker": ticker,
               "per": per, "pbr": pbr, "eps": eps, "bps": bps, "div": div})
        conn.commit()

    return True


def _save_daily_ohlcv(engine, df):
    """Save daily OHLCV to DB."""
    from sqlalchemy import text

    with engine.connect() as conn:
        for _, row in df.iterrows():
            conn.execute(
                text("""
                    INSERT INTO ohlcv (time, ticker, timeframe, open, high, low, close, volume)
                    VALUES (:time, :ticker, :timeframe, :open, :high, :low, :close, :volume)
                    ON CONFLICT (time, ticker, timeframe) DO UPDATE SET
                        open   = EXCLUDED.open,
                        high   = EXCLUDED.high,
                        low    = EXCLUDED.low,
                        close  = EXCLUDED.close,
                        volume = EXCLUDED.volume
                """),
                {
                    "time": row.get("time", row.get("date")),
                    "ticker": row["ticker"],
                    "timeframe": row["timeframe"],
                    "open": float(row["open"]),
                    "high": float(row["high"]),
                    "low": float(row["low"]),
                    "close": float(row["close"]),
                    "volume": int(row["volume"]),
                },
            )
        conn.commit()


def _aggregate_krx_weekly_monthly(engine, tickers: list[str], days_back: int = 90) -> dict:
    """KRX 일봉에서 주봉(W)·월봉(M)을 집계해 ohlcv 테이블에 upsert.

    days_back: 집계에 사용할 일봉 데이터 범위 (기본 90일).
    초기 backfill 시에는 365+ 로 호출한다.
    """
    import pandas as pd
    from sqlalchemy import text

    if not tickers:
        return {"weekly": 0, "monthly": 0}

    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT o.time, o.ticker, o.open, o.high, o.low, o.close, o.volume
            FROM ohlcv o
            JOIN stocks s ON s.ticker = o.ticker
            WHERE o.timeframe = 'D'
              AND o.ticker = ANY(:tickers)
              AND s.market IN ('KOSPI', 'KOSDAQ')
              AND o.time >= NOW() - (:days * INTERVAL '1 day')
            ORDER BY o.ticker, o.time
        """), {"tickers": tickers, "days": days_back}).fetchall()

    if not rows:
        return {"weekly": 0, "monthly": 0}

    df = pd.DataFrame(rows, columns=["time", "ticker", "open", "high", "low", "close", "volume"])
    df["time"] = pd.to_datetime(df["time"], utc=True)

    weekly_parts, monthly_parts = [], []
    for ticker, grp in df.groupby("ticker"):
        data = grp.set_index("time").sort_index()[["open", "high", "low", "close", "volume"]]

        w = data.resample("W-FRI").agg(
            {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
        ).dropna().reset_index()
        w["ticker"] = ticker
        w["timeframe"] = "W"
        # 진행 중인 현재 주봉도 포함 (label이 미래 금요일이어도 차트에 표시)
        weekly_parts.append(w)

        m = data.resample("ME").agg(
            {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
        ).dropna().reset_index()
        m["ticker"] = ticker
        m["timeframe"] = "M"
        # 진행 중인 현재 월봉도 포함
        monthly_parts.append(m)

    to_upsert = pd.concat(
        [p for parts in [weekly_parts, monthly_parts] for p in parts if not p.empty],
        ignore_index=True,
    )
    if to_upsert.empty:
        return {"weekly": 0, "monthly": 0}

    total_w = int((to_upsert["timeframe"] == "W").sum())
    total_m = int((to_upsert["timeframe"] == "M").sum())

    # executemany로 bulk upsert (행별 루프보다 빠름)
    records = [
        {
            "time": row["time"].to_pydatetime(),
            "ticker": row["ticker"],
            "timeframe": row["timeframe"],
            "open": float(row["open"]), "high": float(row["high"]),
            "low":  float(row["low"]),  "close": float(row["close"]),
            "volume": int(row["volume"]),
        }
        for _, row in to_upsert.iterrows()
    ]
    upsert_sql = text("""
        INSERT INTO ohlcv (time, ticker, timeframe, open, high, low, close, volume)
        VALUES (:time, :ticker, :timeframe, :open, :high, :low, :close, :volume)
        ON CONFLICT (time, ticker, timeframe) DO UPDATE SET
            open = EXCLUDED.open, high = EXCLUDED.high,
            low  = EXCLUDED.low,  close = EXCLUDED.close,
            volume = EXCLUDED.volume
    """)
    chunk_size = 1000
    with engine.connect() as conn:
        for i in range(0, len(records), chunk_size):
            conn.execute(upsert_sql, records[i: i + chunk_size])
        conn.commit()

    logger.info("KRX W/M 집계 완료: 주봉 %d개, 월봉 %d개 upserted", total_w, total_m)
    return {"weekly": total_w, "monthly": total_m}


@celery.task(
    name="app.tasks.run_daily_inference",
    autoretry_for=(Exception,),
    max_retries=3,
    default_retry_delay=300,
    retry_backoff=False,
)
def run_daily_inference(market_filter: str | None = None):
    """Run chain inference (L1~L3) for active stocks after daily data collection.

    market_filter: "US" | "JP" | "KR" (US·JP 이외 전부) | None (전체, 수동 실행용)
    """
    from sqlalchemy import create_engine
    from app.config import settings

    engine = create_engine(settings.DATABASE_SYNC_URL)

    with engine.connect() as conn:
        tickers = _select_inference_tickers(conn, market_filter)

    logger.info(f"Running daily inference for {len(tickers)} stocks (market={market_filter or 'ALL'})")

    success, failed = 0, 0
    for ticker in tickers:
        try:
            _run_inference_for_ticker(engine, ticker)
            success += 1
        except Exception as e:
            logger.error(f"Inference failed for {ticker}: {e}")
            failed += 1

    logger.info(f"Daily inference done: {success} success, {failed} failed")
    return {"success": success, "failed": failed}


_US_MARKETS = ["NASDAQ", "NYSE", "AMEX"]
_JP_MARKETS = ["TSE"]


def _select_inference_tickers(conn, market_filter: str | None) -> list[str]:
    """추론 대상 종목. KR은 US·JP를 뺀 나머지라 어느 스케줄에서도 빠지는 종목이 없다."""
    from sqlalchemy import text

    clauses = {
        None: ("", []),
        "US": ("AND market = ANY(:markets)", _US_MARKETS),
        "JP": ("AND market = ANY(:markets)", _JP_MARKETS),
        "KR": ("AND NOT (COALESCE(market, '') = ANY(:markets))", _US_MARKETS + _JP_MARKETS),
    }
    clause, markets = clauses[market_filter]
    result = conn.execute(
        text(f"SELECT ticker FROM stocks WHERE is_active = true {clause}"),
        {"markets": markets} if clause else {},
    )
    return [r[0] for r in result]


# 분석 결과는 종목·시간프레임별로 하루(KST) 1행만 남긴다. INSERT 직전에 같은 날 행을 지운다.
_TODAY_KST_SQL = "date_trunc('day', now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul'"


def _delete_today_waves(conn, ticker: str, timeframes: list[str]) -> None:
    from sqlalchemy import text

    conn.execute(
        text(
            "DELETE FROM wave_analysis WHERE ticker = :ticker "
            f"AND timeframe = ANY(:tfs) AND analyzed_at >= {_TODAY_KST_SQL}"
        ),
        {"ticker": ticker, "tfs": timeframes},
    )


def _run_inference_for_ticker(engine, ticker: str):
    """Run chain inference for a single ticker and save results."""
    import pandas as pd
    import numpy as np
    from sqlalchemy import text
    from datetime import timezone

    # Load OHLCV data
    with engine.connect() as conn:
        for timeframe in ["M", "W", "D"]:
            result = conn.execute(
                text("SELECT * FROM ohlcv WHERE ticker = :ticker AND timeframe = :tf ORDER BY time DESC LIMIT 300"),
                {"ticker": ticker, "tf": timeframe},
            )
            rows = result.fetchall()
            if len(rows) < 20:
                continue

            df = pd.DataFrame(rows, columns=result.keys())

            # Compute basic regime score from price data
            close = df["close"].astype(float).values[::-1]
            if len(close) < 20:
                continue

            ema_20 = pd.Series(close).ewm(span=20, adjust=False).mean().values
            ema_slope = (ema_20[-1] - ema_20[-5]) / (ema_20[-5] + 1e-10)
            price_vs_ema = (close[-1] - ema_20[-1]) / (ema_20[-1] + 1e-10)

            regime_score = float(np.clip(0.6 * ema_slope * 50 + 0.4 * price_vs_ema * 5, -1, 1))
            direction = "bull" if regime_score > 0.1 else ("bear" if regime_score < -0.1 else "neutral")
            confidence = float(min(abs(regime_score) + 0.3, 1.0))

            now = datetime.now(timezone.utc).isoformat()

            _delete_today_waves(conn, ticker, [timeframe])
            conn.execute(
                text("""
                    INSERT INTO wave_analysis (ticker, analyzed_at, timeframe, regime_score, direction, confidence, chain_output)
                    VALUES (:ticker, :analyzed_at, :tf, :regime, :dir, :conf, :chain)
                    ON CONFLICT (ticker, analyzed_at, timeframe) DO UPDATE SET
                        regime_score = EXCLUDED.regime_score,
                        direction = EXCLUDED.direction,
                        confidence = EXCLUDED.confidence
                """),
                {
                    "ticker": ticker, "analyzed_at": now, "tf": timeframe,
                    "regime": regime_score, "dir": direction, "conf": confidence,
                    "chain": f'{{"regime_score": {regime_score}, "confidence": {confidence}}}',
                },
            )

        # Get daily analysis for chaining to intraday
        d_result = conn.execute(
            text("""
                SELECT regime_score, direction, confidence FROM wave_analysis
                WHERE ticker = :ticker AND timeframe = 'D'
                ORDER BY analyzed_at DESC LIMIT 1
            """),
            {"ticker": ticker},
        )
        d_row = d_result.fetchone()
        if d_row and d_row[0] is not None:
            _run_intraday_inference(conn, ticker, float(d_row[0]), d_row[1], float(d_row[2]))

        # Compute entry grade
        _compute_and_save_grade(conn, ticker)
        conn.commit()


def _run_intraday_inference(conn, ticker: str, d_score: float, d_direction: str, d_confidence: float):
    """Generate L4/L5/L6 intraday analysis from daily data chain."""
    import pandas as pd
    import numpy as np
    from sqlalchemy import text
    from datetime import timezone
    import json

    # Load recent daily data for intraday simulation
    result = conn.execute(
        text("SELECT * FROM ohlcv WHERE ticker = :ticker AND timeframe = 'D' ORDER BY time DESC LIMIT 60"),
        {"ticker": ticker},
    )
    rows = result.fetchall()
    if len(rows) < 10:
        return

    df = pd.DataFrame(rows, columns=result.keys())
    close = df["close"].astype(float).values[::-1]
    high = df["high"].astype(float).values[::-1]
    low = df["low"].astype(float).values[::-1]
    volume = df["volume"].astype(float).values[::-1]

    now = datetime.now(timezone.utc).isoformat()
    _delete_today_waves(conn, ticker, ["60m", "15m", "5m"])

    # === L4: 60m - Intraday Momentum ===
    ema_10 = pd.Series(close).ewm(span=10, adjust=False).mean().values
    ema_10_slope = (ema_10[-1] - ema_10[-3]) / (ema_10[-3] + 1e-10)
    price_vs_ema10 = (close[-1] - ema_10[-1]) / (ema_10[-1] + 1e-10)

    # Volume cluster (recent volume vs avg)
    vol_ratio = volume[-1] / (np.mean(volume[-20:]) + 1e-10)
    vol_signal = np.clip((vol_ratio - 1.0) * 0.5, -0.3, 0.3)

    # RSI-like momentum
    deltas = np.diff(close[-15:])
    gains = np.mean(deltas[deltas > 0]) if any(deltas > 0) else 0
    losses = -np.mean(deltas[deltas < 0]) if any(deltas < 0) else 0.001
    rsi = gains / (gains + losses)
    rsi_signal = (rsi - 0.5) * 0.4  # -0.2 to +0.2

    # Chain: incorporate L3 daily score
    momentum_score = float(np.clip(
        0.35 * d_score + 0.30 * (ema_10_slope * 30) + 0.20 * rsi_signal + 0.15 * vol_signal,
        -1, 1
    ))
    l4_direction = "bull" if momentum_score > 0.1 else ("bear" if momentum_score < -0.1 else "neutral")
    l4_confidence = float(min(abs(momentum_score) + 0.25, 1.0))

    conn.execute(
        text("""
            INSERT INTO wave_analysis (ticker, analyzed_at, timeframe, regime_score, direction, confidence, chain_output)
            VALUES (:ticker, :analyzed_at, :tf, :regime, :dir, :conf, :chain)
            ON CONFLICT (ticker, analyzed_at, timeframe) DO UPDATE SET
                regime_score = EXCLUDED.regime_score, direction = EXCLUDED.direction, confidence = EXCLUDED.confidence, chain_output = EXCLUDED.chain_output
        """),
        {
            "ticker": ticker, "analyzed_at": now, "tf": "60m",
            "regime": momentum_score, "dir": l4_direction, "conf": l4_confidence,
            "chain": json.dumps({"momentum_score": momentum_score, "vol_ratio": round(vol_ratio, 2), "rsi": round(rsi, 3), "chain_from": "D"}),
        },
    )

    # === L5: 15m - Entry Timing Signal ===
    ema_7 = pd.Series(close).ewm(span=7, adjust=False).mean().values
    ema_7_slope = (ema_7[-1] - ema_7[-2]) / (ema_7[-2] + 1e-10)

    # Squeeze detection (volatility compression)
    recent_range = high[-5:] - low[-5:]
    avg_range = np.mean(high[-20:] - low[-20:])
    squeeze = 1.0 - min(np.mean(recent_range) / (avg_range + 1e-10), 2.0)
    squeeze_signal = max(squeeze, 0) * 0.3  # Compression = potential entry

    # Mean reversion from support
    recent_low = np.min(low[-10:])
    sr_distance = (close[-1] - recent_low) / (recent_low + 1e-10)
    sr_signal = np.clip(0.3 - sr_distance * 3, -0.2, 0.3)  # Near support = higher entry signal

    # Chain from L4
    entry_probability = float(np.clip(
        0.30 * momentum_score + 0.25 * (ema_7_slope * 20) + 0.25 * squeeze_signal + 0.20 * sr_signal,
        -1, 1
    ))
    # Convert to 0-1 probability
    entry_prob_01 = float(np.clip((entry_probability + 1) / 2, 0, 1))
    l5_direction = "bull" if entry_probability > 0.1 else ("bear" if entry_probability < -0.1 else "neutral")
    l5_confidence = float(min(abs(entry_probability) + 0.2, 1.0))

    # Determine signal strength
    if entry_prob_01 >= 0.7:
        signal_strength = "strong"
    elif entry_prob_01 >= 0.5:
        signal_strength = "moderate"
    else:
        signal_strength = "weak"

    conn.execute(
        text("""
            INSERT INTO wave_analysis (ticker, analyzed_at, timeframe, regime_score, direction, confidence, chain_output)
            VALUES (:ticker, :analyzed_at, :tf, :regime, :dir, :conf, :chain)
            ON CONFLICT (ticker, analyzed_at, timeframe) DO UPDATE SET
                regime_score = EXCLUDED.regime_score, direction = EXCLUDED.direction, confidence = EXCLUDED.confidence, chain_output = EXCLUDED.chain_output
        """),
        {
            "ticker": ticker, "analyzed_at": now, "tf": "15m",
            "regime": entry_probability, "dir": l5_direction, "conf": l5_confidence,
            "chain": json.dumps({
                "entry_probability": round(entry_prob_01, 3),
                "signal_strength": signal_strength,
                "squeeze": round(float(squeeze), 3),
                "sr_distance": round(float(sr_distance), 3),
                "chain_from": "60m",
            }),
        },
    )

    # === L6: 5m - Precision Entry ===
    ema_5 = pd.Series(close).ewm(span=5, adjust=False).mean().values
    ema_5_slope = (ema_5[-1] - ema_5[-2]) / (ema_5[-2] + 1e-10)

    # Volume delta (buy vs sell pressure proxy)
    vol_delta = 0
    for i in range(-5, 0):
        if close[i] > close[i-1]:
            vol_delta += volume[i]
        else:
            vol_delta -= volume[i]
    vol_imbalance = np.clip(vol_delta / (np.sum(volume[-5:]) + 1e-10), -1, 1)

    # Tick momentum (short-term price acceleration)
    tick_mom = (close[-1] - close[-3]) / (close[-3] + 1e-10)

    # Chain from L5
    execute_score = float(np.clip(
        0.30 * entry_probability + 0.25 * (ema_5_slope * 15) + 0.25 * vol_imbalance * 0.5 + 0.20 * tick_mom * 10,
        -1, 1
    ))
    execute_prob = float(np.clip((execute_score + 1) / 2, 0, 1))
    l6_direction = "bull" if execute_score > 0.1 else ("bear" if execute_score < -0.1 else "neutral")
    l6_confidence = float(min(abs(execute_score) + 0.15, 1.0))

    # Action recommendation
    if execute_prob >= 0.7 and l4_direction == "bull":
        action = "execute_buy"
    elif execute_prob >= 0.7 and l4_direction == "bear":
        action = "execute_sell"
    elif execute_prob >= 0.5:
        action = "prepare"
    else:
        action = "wait"

    conn.execute(
        text("""
            INSERT INTO wave_analysis (ticker, analyzed_at, timeframe, regime_score, direction, confidence, chain_output)
            VALUES (:ticker, :analyzed_at, :tf, :regime, :dir, :conf, :chain)
            ON CONFLICT (ticker, analyzed_at, timeframe) DO UPDATE SET
                regime_score = EXCLUDED.regime_score, direction = EXCLUDED.direction, confidence = EXCLUDED.confidence, chain_output = EXCLUDED.chain_output
        """),
        {
            "ticker": ticker, "analyzed_at": now, "tf": "5m",
            "regime": execute_score, "dir": l6_direction, "conf": l6_confidence,
            "chain": json.dumps({
                "execute_score": round(execute_prob, 3),
                "action": action,
                "vol_imbalance": round(float(vol_imbalance), 3),
                "tick_momentum": round(float(tick_mom), 4),
                "chain_from": "15m",
            }),
        },
    )


def _compute_and_save_grade(conn, ticker: str):
    """Compute and save entry grade for a ticker based on latest wave analysis."""
    from sqlalchemy import text
    from datetime import timezone
    import numpy as np

    # Get latest wave analysis per timeframe
    result = conn.execute(
        text("""
            SELECT DISTINCT ON (timeframe) timeframe, regime_score, direction, confidence
            FROM wave_analysis WHERE ticker = :ticker
            ORDER BY timeframe, analyzed_at DESC
        """),
        {"ticker": ticker},
    )
    analyses = {r[0]: {"score": float(r[1]) if r[1] else 0, "dir": r[2], "conf": float(r[3]) if r[3] else 0} for r in result}

    if not analyses:
        return

    m_score = analyses.get("M", {}).get("score", 0)
    w_score = analyses.get("W", {}).get("score", 0)
    d_score = analyses.get("D", {}).get("score", 0)

    # MTF alignment
    weighted = 0.4 * m_score + 0.35 * w_score + 0.25 * d_score
    signs = [1 if s > 0.1 else (-1 if s < -0.1 else 0) for s in [m_score, w_score, d_score]]
    agreement = sum(1 for s in signs if s == signs[0]) / len(signs) if signs else 0

    # TB probability approximation (from confidence weighted average)
    tb_prob = float(np.clip(0.5 + weighted * 0.3 + agreement * 0.2, 0, 1))

    # Grade assignment
    if tb_prob >= 0.8 and agreement >= 0.8:
        grade = "A"
    elif tb_prob >= 0.65 and agreement >= 0.6:
        grade = "B"
    elif tb_prob >= 0.5 and agreement >= 0.4:
        grade = "C"
    else:
        grade = "D"

    # AI comment
    direction = "bull" if weighted > 0.1 else ("bear" if weighted < -0.1 else "neutral")
    comments = {
        ("A", "bull"): "월봉/주봉/일봉이 모두 상승 정렬. 좋은 진입 기회로 판단됩니다.",
        ("A", "bear"): "강한 하락 추세 속 강한 반등 신호. 숏커버링 기회 가능성.",
        ("B", "bull"): "대체로 상승 흐름이나 일부 역행 신호. 분할 매수 권장.",
        ("B", "bear"): "하락 추세 중 반등 시도. 단기 매매 가능하나 중기 추세 주의.",
        ("C", "bull"): "상승 시도 중이나 확신도 부족. 소량 분할 매수 후 추가 확인 필요.",
        ("C", "neutral"): "타임프레임 간 방향 혼재. 단기 매매는 가능하나 주의 필요.",
        ("D", "bear"): "다수 타임프레임이 하락 신호. 매수 진입은 비권장. 관망 권장.",
    }
    explanation = comments.get((grade, direction), comments.get((grade, "neutral"), "분석 결과를 확인하세요."))

    now = datetime.now(timezone.utc).isoformat()
    conn.execute(
        text(f"DELETE FROM entry_grades WHERE ticker = :ticker AND graded_at >= {_TODAY_KST_SQL}"),
        {"ticker": ticker},
    )
    conn.execute(
        text("""
            INSERT INTO entry_grades (ticker, graded_at, grade, tb_probability, mtf_alignment, explanation)
            VALUES (:ticker, :graded_at, :grade, :tb, :mtf, :expl)
            ON CONFLICT (ticker, graded_at) DO NOTHING
        """),
        {
            "ticker": ticker, "graded_at": now, "grade": grade,
            "tb": float(tb_prob), "mtf": float(agreement), "expl": explanation,
        },
    )


@celery.task(name="app.tasks.prune_analysis_history")
def prune_analysis_history():
    """보관 기간이 지난 분석 이력 삭제. ANALYSIS_RETENTION_DAYS <= 0 이면 아무것도 하지 않는다."""
    from sqlalchemy import create_engine
    from app.config import settings

    days = settings.ANALYSIS_RETENTION_DAYS
    if days <= 0:
        return {"status": "disabled"}

    engine = create_engine(settings.DATABASE_SYNC_URL)
    with engine.begin() as conn:
        deleted = _prune_analysis_history(conn, days)
    logger.info("분석 이력 정리(%d일 초과): %s", days, deleted)
    return deleted


def _prune_analysis_history(conn, days: int) -> dict:
    """days일보다 오래된 행 삭제. 종목(·시간프레임)별 최신 행은 남긴다."""
    from sqlalchemy import text

    waves = conn.execute(
        text("""
            DELETE FROM wave_analysis w
            WHERE w.analyzed_at < now() - make_interval(days => :days)
              AND EXISTS (SELECT 1 FROM wave_analysis n
                          WHERE n.ticker = w.ticker AND n.timeframe = w.timeframe
                            AND n.analyzed_at > w.analyzed_at)
        """),
        {"days": days},
    ).rowcount
    grades = conn.execute(
        text("""
            DELETE FROM entry_grades g
            WHERE g.graded_at < now() - make_interval(days => :days)
              AND EXISTS (SELECT 1 FROM entry_grades n
                          WHERE n.ticker = g.ticker AND n.graded_at > g.graded_at)
        """),
        {"days": days},
    ).rowcount
    return {"wave_analysis": waves, "entry_grades": grades}


@celery.task(name="app.tasks.check_model_performance")
def check_model_performance():
    """Weekly model performance check."""
    logger.info("Model performance check - placeholder for Phase 2+")
    return {"status": "ok"}


@celery.task(
    name="app.tasks.evaluate_alerts",
    autoretry_for=(Exception,),
    max_retries=3,
    default_retry_delay=120,
    retry_backoff=False,
)
def evaluate_alerts(market_filter: str | None = None):
    """Evaluate all active alert configs and fire alerts when conditions are met.

    market_filter:
        None  → KR + JP markets (KOSPI, KOSDAQ, TSE) — called at 16:15 KST
        "US"  → NASDAQ + NYSE only — called at 07:15 KST after US inference

    notify_interval:
        on_change → fire only when condition is triggered (6-hour dedup)
        daily     → fire current-status summary every day (23-hour dedup)
        weekly    → fire weekly summary on Fridays only (6-day dedup)
    """
    from datetime import datetime, timezone, timedelta
    from sqlalchemy import create_engine, text
    from app.config import settings

    engine = create_engine(settings.DATABASE_SYNC_URL)
    today_weekday = datetime.now(timezone.utc).weekday()  # 0=Mon … 4=Fri

    us_markets = ("NASDAQ", "NYSE")

    with engine.connect() as conn:
        if market_filter == "US":
            market_clause = "AND s.market IN ('NASDAQ', 'NYSE')"
        else:
            market_clause = "AND s.market NOT IN ('NASDAQ', 'NYSE')"

        configs = conn.execute(text(f"""
            SELECT ac.id, ac.user_id, ac.ticker, ac.alert_type, ac.threshold,
                   ac.channel, COALESCE(ac.notify_interval, 'on_change') AS notify_interval
            FROM alert_configs ac
            JOIN stocks s ON s.ticker = ac.ticker
            WHERE ac.is_active = true {market_clause}
        """)).fetchall()

        if not configs:
            logger.info("No active alert configs found (market_filter=%s)", market_filter)
            return {"evaluated": 0, "fired": 0}

        # Preload latest + previous grades per ticker
        grade_data: dict = {}
        grade_rows = conn.execute(text("""
            SELECT ticker, grade, graded_at FROM (
                SELECT ticker, grade, graded_at,
                    ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY graded_at DESC) as rn
                FROM entry_grades
            ) sub WHERE rn <= 2
            ORDER BY ticker, graded_at DESC
        """)).fetchall()
        for r in grade_rows:
            ticker = r[0]
            if ticker not in grade_data:
                grade_data[ticker] = {"current": r[1], "previous": None}
            else:
                grade_data[ticker]["previous"] = r[1]

        # Preload latest MTF alignment per ticker
        alignment_data: dict = {}
        align_rows = conn.execute(text("""
            WITH latest_waves AS (
                SELECT DISTINCT ON (ticker, timeframe)
                    ticker, timeframe, regime_score
                FROM wave_analysis
                ORDER BY ticker, timeframe, analyzed_at DESC
            )
            SELECT ticker, timeframe, regime_score FROM latest_waves
            WHERE timeframe IN ('M', 'W', 'D')
        """)).fetchall()
        for r in align_rows:
            ticker = r[0]
            if ticker not in alignment_data:
                alignment_data[ticker] = {}
            alignment_data[ticker][r[1]] = float(r[2]) if r[2] is not None else 0

        fired = 0
        now_utc = datetime.now(timezone.utc)

        for config in configs:
            config_id, user_id, ticker, alert_type, threshold, channel, notify_interval = config

            # ── Determine message + dedup window based on interval ──
            if notify_interval == "daily":
                message = _generate_status_summary(ticker, grade_data.get(ticker, {}), alignment_data.get(ticker, {}), "daily")
                dedup_cutoff = now_utc - timedelta(hours=23)

            elif notify_interval == "weekly":
                if today_weekday != 4:  # 금요일(4)이 아니면 건너뜀
                    continue
                message = _generate_status_summary(ticker, grade_data.get(ticker, {}), alignment_data.get(ticker, {}), "weekly")
                dedup_cutoff = now_utc - timedelta(days=6)

            else:  # on_change (기본)
                message = _evaluate_single_alert(
                    alert_type, ticker, threshold,
                    grade_data.get(ticker, {}),
                    alignment_data.get(ticker, {}),
                )
                dedup_cutoff = now_utc - timedelta(hours=6)

            if not message:
                continue

            dup = conn.execute(text("""
                SELECT 1 FROM alert_history
                WHERE user_id = :uid AND ticker = :ticker AND alert_type = :atype
                  AND sent_at > :cutoff
                LIMIT 1
            """), {"uid": user_id, "ticker": ticker, "atype": alert_type, "cutoff": dedup_cutoff}).scalar()

            if not dup:
                conn.execute(text("""
                    INSERT INTO alert_history (user_id, ticker, alert_type, message)
                    VALUES (:uid, :ticker, :atype, :msg)
                """), {"uid": user_id, "ticker": ticker, "atype": alert_type, "msg": message})
                fired += 1
                logger.info("Alert fired: %s [%s] interval=%s -> user %s", alert_type, ticker, notify_interval, user_id)

        conn.commit()

    logger.info("Alert evaluation done (market=%s): %d evaluated, %d fired", market_filter, len(configs), fired)
    return {"evaluated": len(configs), "fired": fired}


def _generate_status_summary(ticker: str, grade_info: dict, alignment_info: dict, period: str) -> str:
    """Generate a periodic status summary message (daily or weekly)."""
    grade = grade_info.get("current") or "-"
    weights = {"M": 0.40, "W": 0.35, "D": 0.25}
    alignment_score = sum(weights.get(tf, 0) * alignment_info.get(tf, 0) for tf in weights)
    direction = "상승" if alignment_score > 0.1 else ("하락" if alignment_score < -0.1 else "중립")
    label = "주간 요약" if period == "weekly" else "오늘의 상태"
    return f"[{ticker}] {label}: 등급 {grade}, {direction} 정렬 ({alignment_score:+.2f})"


def _evaluate_single_alert(
    alert_type: str,
    ticker: str,
    threshold: dict | None,
    grade_info: dict,
    alignment_info: dict,
) -> str | None:
    """Evaluate a single alert condition. Returns message string if triggered, None otherwise."""

    current_grade = grade_info.get("current")
    previous_grade = grade_info.get("previous")

    # Calculate alignment score
    weights = {"M": 0.40, "W": 0.35, "D": 0.25}
    alignment_score = sum(weights.get(tf, 0) * alignment_info.get(tf, 0) for tf in weights)
    direction = "bull" if alignment_score > 0.1 else ("bear" if alignment_score < -0.1 else "neutral")

    if alert_type == "grade_change":
        if current_grade and previous_grade and current_grade != previous_grade:
            upgrade = "A B C D".index(previous_grade) > "A B C D".index(current_grade) if previous_grade in "ABCD" and current_grade in "ABCD" else False
            verb = "상향" if upgrade else "하향"
            return f"[{ticker}] 진입 등급이 {previous_grade} -> {current_grade}으로 {verb}되었습니다."
        return None

    elif alert_type == "risk_warning":
        messages = []
        if current_grade == "D":
            messages.append(f"[{ticker}] 등급 D — 다수 타임프레임 하락 신호. 매수 비권장.")
        if direction == "bear" and alignment_score < -0.3:
            messages.append(f"[{ticker}] 강한 하락 정렬 (정렬도: {alignment_score:.2f}). 리스크 관리 필요.")
        return " ".join(messages) if messages else None

    elif alert_type == "alignment_shift":
        # Trigger if alignment crossed zero meaningfully
        min_shift = (threshold or {}).get("min_score", 0.2)
        if abs(alignment_score) >= min_shift:
            if direction == "bull":
                return f"[{ticker}] 파동 정렬이 상승으로 전환 (정렬도: {alignment_score:+.3f})"
            elif direction == "bear":
                return f"[{ticker}] 파동 정렬이 하락으로 전환 (정렬도: {alignment_score:+.3f})"
        return None

    elif alert_type == "scenario_change":
        # Trigger when regime score crosses a threshold
        score_threshold = (threshold or {}).get("regime_score", 0.5)
        m_score = alignment_info.get("M", 0)
        if abs(m_score) >= score_threshold:
            direction_text = "강세" if m_score > 0 else "약세"
            return f"[{ticker}] 월봉 Regime Score가 {direction_text} 영역 진입 ({m_score:+.3f})"
        return None

    elif alert_type == "supply_anomaly":
        # Placeholder — supply data not yet populated in Phase 1
        return None

    return None


@celery.task(name="app.tasks.seed_us_stocks")
def seed_us_stocks():
    """미국 주요 종목을 DB에 등록하고 OHLCV 백필 (최초 1회 실행)."""
    import time as _time
    from sqlalchemy import create_engine, text
    from app.config import settings
    from data_pipeline.collectors.yfinance_collector import US_STOCK_LIST, collect_us_daily_ohlcv, aggregate_weekly, aggregate_monthly

    engine = create_engine(settings.DATABASE_SYNC_URL)

    inserted = 0
    with engine.connect() as conn:
        for ticker, name, market, sector in US_STOCK_LIST:
            try:
                conn.execute(text("""
                    INSERT INTO stocks (ticker, name, market, sector, is_active)
                    VALUES (:ticker, :name, :market, :sector, true)
                    ON CONFLICT (ticker) DO UPDATE SET
                        name = EXCLUDED.name,
                        market = EXCLUDED.market,
                        sector = EXCLUDED.sector,
                        is_active = true
                """), {"ticker": ticker, "name": name, "market": market, "sector": sector})
                inserted += 1
            except Exception as e:
                logger.warning(f"Stock seed error [{ticker}]: {e}")
        conn.commit()

    logger.info(f"US stock seed: {inserted} stocks registered")

    # OHLCV 백필 (2년치)
    from datetime import datetime, timedelta
    start_date = (datetime.now() - timedelta(days=365 * 2)).strftime("%Y-%m-%d")
    end_date = datetime.now().strftime("%Y-%m-%d")

    success, failed = 0, 0
    for ticker, _, _, _ in US_STOCK_LIST:
        try:
            daily = collect_us_daily_ohlcv(ticker, start_date, end_date)
            if daily.empty:
                failed += 1
                continue
            weekly = aggregate_weekly(daily)
            monthly = aggregate_monthly(daily)

            for df in [daily, weekly, monthly]:
                if not df.empty:
                    _save_daily_ohlcv(engine, df)

            success += 1
            _time.sleep(0.3)
        except Exception as e:
            logger.error(f"US backfill failed [{ticker}]: {e}")
            failed += 1

    logger.info(f"US OHLCV backfill: {success} success, {failed} failed")
    return {"seeded": inserted, "success": success, "failed": failed}


@celery.task(
    name="app.tasks.collect_us_data",
    autoretry_for=(Exception,),
    max_retries=3,
    default_retry_delay=300,
    retry_backoff=False,
)
def collect_us_data():
    """미국 OHLCV 수집 — 네이버 해외주식 API.

    한국 서버 IP에서 yfinance 는 Yahoo rate-limit 으로 전량 실패하므로, rate-limit
    이 사실상 없는 네이버 금융 해외 API(api.stock.naver.com)로 종목별 일별 시세를
    수집한다. 50일 윈도우를 받아 D/W/M 봉을 재집계 후 upsert.
    """
    import time as _time
    from datetime import datetime, timedelta, timezone as _tz
    from sqlalchemy import create_engine, text
    from app.config import settings
    from data_pipeline.collectors.naver_world_collector import resolve_and_fetch

    engine = create_engine(settings.DATABASE_SYNC_URL)

    with engine.connect() as conn:
        result = conn.execute(text(
            "SELECT ticker, market FROM stocks WHERE is_active = true "
            "AND market IN ('NYSE', 'NASDAQ', 'AMEX')"
        ))
        tickers = [(r[0], r[1]) for r in result]

    if not tickers:
        logger.info("US stocks not in DB — run seed_us_stocks.py first")
        return {"success": 0, "failed": 0}

    _KST = _tz(timedelta(hours=9))
    now_kst = datetime.now(_KST)
    start_date = (now_kst - timedelta(days=50)).strftime("%Y%m%d")
    end_date = now_kst.strftime("%Y%m%d")

    success, failed = 0, 0
    for ticker, market in tickers:
        try:
            _code, daily = resolve_and_fetch(ticker, market, start_date, end_date, nation="USA")
            if not daily:
                failed += 1
                continue
            _save_naver_ohlcv(engine, ticker, daily)
            success += 1
            _time.sleep(0.05)
        except Exception as e:
            logger.debug(f"US Naver collect error [{ticker}]: {e}")
            failed += 1

    logger.info(f"US data collection (Naver): {success} success, {failed} failed")
    return {"success": success, "failed": failed, "total": len(tickers)}


@celery.task(name="app.tasks.seed_japan_stocks")
def seed_japan_stocks():
    """일본 주요 종목을 DB에 등록하고 OHLCV 백필 (최초 1회 실행)."""
    import time as _time
    from sqlalchemy import create_engine, text
    from app.config import settings
    from data_pipeline.collectors.yfinance_collector import JAPAN_STOCK_LIST, collect_japan_daily_ohlcv, aggregate_weekly, aggregate_monthly

    engine = create_engine(settings.DATABASE_SYNC_URL)

    inserted = 0
    with engine.connect() as conn:
        for ticker, name, market, sector, name_en in JAPAN_STOCK_LIST:
            try:
                conn.execute(text("""
                    INSERT INTO stocks (ticker, name, name_en, market, sector, is_active)
                    VALUES (:ticker, :name, :name_en, :market, :sector, true)
                    ON CONFLICT (ticker) DO UPDATE SET
                        name = EXCLUDED.name,
                        name_en = EXCLUDED.name_en,
                        market = EXCLUDED.market,
                        sector = EXCLUDED.sector,
                        is_active = true
                """), {"ticker": ticker, "name": name, "name_en": name_en, "market": market, "sector": sector})
                inserted += 1
            except Exception as e:
                logger.warning(f"Japan stock seed error [{ticker}]: {e}")
        conn.commit()

    logger.info(f"Japan stock seed: {inserted} stocks registered")

    from datetime import datetime, timedelta
    start_date = (datetime.now() - timedelta(days=365 * 2)).strftime("%Y-%m-%d")
    end_date = datetime.now().strftime("%Y-%m-%d")

    success, failed = 0, 0
    for ticker, _, _, _, _ in JAPAN_STOCK_LIST:
        try:
            daily = collect_japan_daily_ohlcv(ticker, start_date, end_date)
            if daily.empty:
                failed += 1
                continue
            weekly = aggregate_weekly(daily)
            monthly = aggregate_monthly(daily)
            for df in [daily, weekly, monthly]:
                if not df.empty:
                    _save_daily_ohlcv(engine, df)
            success += 1
            _time.sleep(0.5)
        except Exception as e:
            logger.error(f"Japan backfill failed [{ticker}]: {e}")
            failed += 1

    logger.info(f"Japan OHLCV backfill: {success} success, {failed} failed")
    return {"seeded": inserted, "success": success, "failed": failed}


@celery.task(
    name="app.tasks.collect_japan_data",
    autoretry_for=(Exception,),
    max_retries=3,
    default_retry_delay=300,
    retry_backoff=False,
)
def collect_japan_data():
    """일본 OHLCV 수집 — 네이버 해외주식 API (TSE, reutersCode '{ticker}.T')."""
    import time as _time
    from datetime import datetime, timedelta, timezone as _tz
    from sqlalchemy import create_engine, text
    from app.config import settings
    from data_pipeline.collectors.naver_world_collector import resolve_and_fetch

    engine = create_engine(settings.DATABASE_SYNC_URL)

    with engine.connect() as conn:
        result = conn.execute(text(
            "SELECT ticker FROM stocks WHERE is_active = true AND market = 'TSE'"
        ))
        tickers = [r[0] for r in result]

    if not tickers:
        logger.info("Japan stocks not in DB — run seed_japan_stocks.py first")
        return {"success": 0, "failed": 0}

    _KST = _tz(timedelta(hours=9))
    now_kst = datetime.now(_KST)
    start_date = (now_kst - timedelta(days=50)).strftime("%Y%m%d")
    end_date = now_kst.strftime("%Y%m%d")

    success, failed = 0, 0
    for ticker in tickers:
        try:
            _code, daily = resolve_and_fetch(ticker, "TSE", start_date, end_date, nation="JPN")
            if not daily:
                failed += 1
                continue
            _save_naver_ohlcv(engine, ticker, daily)
            success += 1
            _time.sleep(0.05)
        except Exception as e:
            logger.debug(f"Japan Naver collect error [{ticker}]: {e}")
            failed += 1

    logger.info(f"Japan data collection (Naver): {success} success, {failed} failed")
    return {"success": success, "failed": failed, "total": len(tickers)}


@celery.task(
    name="app.tasks.fetch_economic_calendar",
    autoretry_for=(Exception,),
    max_retries=3,
    default_retry_delay=600,
    retry_backoff=False,
)
def fetch_economic_calendar():
    """Investing.com 스크래핑으로 경제지표 캘린더를 가져와 DB에 저장 (API 키 불필요).

    investing.com이 Cloudflare로 chrome UA/기본 requests를 403 차단하므로, curl_cffi로
    Safari TLS 지문(safari17_0)을 흉내내고 초기 GET으로 세션 쿠키를 확보한 뒤 데이터
    POST를 호출한다. (lastWeek 탭은 investing이 제거해 404 → thisWeek/nextWeek만 사용.)
    """
    import time
    from urllib.parse import urlencode

    from curl_cffi import requests as curl_requests
    from bs4 import BeautifulSoup
    from datetime import date, timedelta, datetime as dt
    from sqlalchemy import create_engine, text
    from app.config import settings

    engine = create_engine(settings.DATABASE_SYNC_URL)

    # 테이블 생성 (없으면)
    with engine.connect() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS economic_events (
                id SERIAL PRIMARY KEY,
                event_date DATE NOT NULL,
                event_time VARCHAR(20),
                country VARCHAR(10) NOT NULL,
                title VARCHAR(300) NOT NULL,
                impact VARCHAR(20),
                forecast VARCHAR(100),
                previous VARCHAR(100),
                actual VARCHAR(100),
                unit VARCHAR(50),
                fetched_at TIMESTAMP DEFAULT NOW(),
                UNIQUE (event_date, country, title)
            )
        """))
        conn.commit()

    # Investing.com 내부 API 스크래핑 (UA/TLS는 curl_cffi impersonate가 Safari로 설정)
    HEADERS = {
        "Accept": "*/*",
        "Accept-Language": "en-US,en;q=0.9",
        "X-Requested-With": "XMLHttpRequest",
        "Referer": "https://www.investing.com/economic-calendar/",
        "Content-Type": "application/x-www-form-urlencoded",
    }

    # Investing.com 국가 코드 (내부 코드)
    COUNTRY_CODES = [5, 72, 4, 35, 37, 11, 25, 6, 12, 17, 22, 39, 14, 43]
    # US=5, EU=72, GB=4, JP=35, CN=37, KR=11, AU=25, CA=6, CH=12, DE=17, FR=22, HK=39, NZ=14, SG=43

    # ceFlags 클래스에서 ISO 2자리 코드로 매핑
    FLAG_TO_ISO = {
        "United_States": "US", "Europe": "EU", "UK": "GB", "United_Kingdom": "GB",
        "Japan": "JP", "China": "CN", "South_Korea": "KR", "Australia": "AU",
        "Canada": "CA", "Switzerland": "CH", "Germany": "DE", "France": "FR",
        "Hong_Kong": "HK", "New_Zealand": "NZ", "India": "IN", "Singapore": "SG",
        "Italy": "IT", "Spain": "ES", "Sweden": "SE", "Norway": "NO",
    }

    # data-img_key 기반 영향도 매핑
    IMPACT_KEY_MAP = {"bull1": "Low", "bull2": "Medium", "bull3": "High"}

    all_events: list[dict] = []

    # Safari 지문 세션 + 초기 GET으로 Cloudflare 쿠키 확보
    session = curl_requests.Session(impersonate="safari17_0")
    try:
        session.get("https://www.investing.com/economic-calendar/",
                    headers={"Accept-Language": "en-US,en;q=0.9"}, timeout=30)
    except Exception as e:
        logger.warning(f"Investing.com 초기 GET 실패: {e}")

    def _build_body(tab: str) -> str:
        # curl_cffi는 리스트 폼값을 반복키로 직렬화하지 못하므로 직접 urlencode
        pairs = [("country[]", c) for c in COUNTRY_CODES]
        pairs += [("importance[]", i) for i in (1, 2, 3)]
        pairs += [("timeZone", 55), ("timeFilter", "timeRemain"),
                  ("currentTab", tab), ("submitFilters", 1), ("limit_from", 0)]
        return urlencode(pairs)

    # lastWeek 탭은 investing이 제거(404) → 현재/차주만. 429 방지 위해 탭 간 지연.
    for i, tab in enumerate(["thisWeek", "nextWeek"]):
        try:
            if i:
                time.sleep(2)
            resp = session.post(
                "https://www.investing.com/economic-calendar/Service/getCalendarFilteredData",
                headers=HEADERS,
                data=_build_body(tab),
                timeout=30,
            )
            if resp.status_code != 200:
                logger.warning(f"Investing.com {tab}: HTTP {resp.status_code}")
                continue

            html = resp.json().get("data", "")
            if not html:
                continue

            soup = BeautifulSoup(html, "html.parser")

            for row in soup.find_all("tr", class_="js-event-item"):
                try:
                    # 날짜/시간: data-event-datetime="2026/04/05 10:00:00"
                    attr_dt = row.get("data-event-datetime", "")
                    if not attr_dt:
                        continue
                    try:
                        edtm = dt.strptime(attr_dt, "%Y/%m/%d %H:%M:%S")
                        event_date = edtm.date()
                        event_time = edtm.strftime("%H:%M") if (edtm.hour or edtm.minute) else None
                    except ValueError:
                        continue

                    # 국가 코드: ceFlags United_States → US
                    flag_span = row.find("span", class_="ceFlags")
                    country = ""
                    if flag_span:
                        for cls in (flag_span.get("class") or []):
                            if cls in FLAG_TO_ISO:
                                country = FLAG_TO_ISO[cls]
                                break
                    if not country:
                        continue

                    # 이벤트 제목
                    event_td = row.find("td", class_="event")
                    if not event_td:
                        continue
                    title = event_td.get_text(strip=True)
                    if not title:
                        continue

                    # 영향도: data-img_key="bull3" 또는 title 속성
                    sentiment_td = row.find("td", class_="sentiment")
                    impact = "Low"
                    if sentiment_td:
                        img_key = sentiment_td.get("data-img_key", "")
                        if img_key in IMPACT_KEY_MAP:
                            impact = IMPACT_KEY_MAP[img_key]
                        else:
                            t_attr = (sentiment_td.get("title") or "").lower()
                            if "high" in t_attr:
                                impact = "High"
                            elif "moderate" in t_attr or "medium" in t_attr:
                                impact = "Medium"

                    def _clean(td):
                        if td is None:
                            return None
                        t = td.get_text(strip=True)
                        return t if t and t not in ("/", "\xa0", "") else None

                    prev_td = row.find("td", class_="prev")
                    fore_td = row.find("td", class_="fore")
                    act_td = row.find("td", class_="act")

                    all_events.append({
                        "event_date": event_date,
                        "event_time": event_time,
                        "country": country,
                        "title": title,
                        "impact": impact,
                        "previous": _clean(prev_td),
                        "forecast": _clean(fore_td),
                        "actual": _clean(act_td),
                    })

                except Exception as e:
                    logger.debug(f"Row parse error: {e}")

        except Exception as e:
            logger.error(f"Investing.com scrape error ({tab}): {e}")

    if not all_events:
        logger.warning("Investing.com에서 가져온 이벤트 없음 — 접속 차단 또는 HTML 구조 변경 가능성")
        return {"saved": 0, "warning": "no events fetched"}

    saved = 0
    with engine.connect() as conn:
        for ev in all_events:
            try:
                conn.execute(text("""
                    INSERT INTO economic_events
                        (event_date, event_time, country, title, impact, forecast, previous, actual)
                    VALUES
                        (:date, :time, :country, :title, :impact, :forecast, :previous, :actual)
                    ON CONFLICT (event_date, country, title) DO UPDATE SET
                        event_time = EXCLUDED.event_time,
                        impact     = EXCLUDED.impact,
                        forecast   = EXCLUDED.forecast,
                        previous   = EXCLUDED.previous,
                        actual     = COALESCE(EXCLUDED.actual, economic_events.actual),
                        fetched_at = NOW()
                """), {
                    "date": ev["event_date"], "time": ev["event_time"],
                    "country": ev["country"], "title": ev["title"],
                    "impact": ev["impact"], "forecast": ev["forecast"],
                    "previous": ev["previous"], "actual": ev["actual"],
                })
                saved += 1
            except Exception as e:
                logger.warning(f"DB insert error: {e}")
        conn.commit()

    logger.info(f"Economic calendar (Investing.com) fetched: {saved} events saved/updated")
    return {"saved": saved}


# ── KRX 실시간 현재가 업데이트 ────────────────────────────────────────────────

@celery.task(
    name="app.tasks.update_krx_realtime_prices",
    autoretry_for=(Exception,),
    max_retries=2,
    default_retry_delay=60,
    retry_backoff=False,
)
def update_krx_realtime_prices():
    """Naver 증권 API로 KRX 전 종목 현재가를 장중 실시간 upsert.

    09:00~15:35 KST 평일에만 실제 업데이트, 그 외 시간은 스킵.
    ohlcv 'D' 행의 close / high / low 만 갱신한다.
    """
    import httpx
    from datetime import datetime, timedelta, timezone as _tz
    from sqlalchemy import create_engine, text
    from app.config import settings

    _KST = _tz(timedelta(hours=9))
    now_kst = datetime.now(_KST)
    h, m = now_kst.hour, now_kst.minute

    if not (9 <= h < 15 or (h == 15 and m <= 35)):
        logger.info("realtime skip: %02d:%02d KST (장 외)", h, m)
        return {"skipped": f"{h:02d}:{m:02d}"}

    # DB의 time 컬럼 값: 당일 09:00 KST (UTC 00:00)
    today_9am = now_kst.replace(hour=9, minute=0, second=0, microsecond=0)

    engine = create_engine(settings.DATABASE_SYNC_URL)
    with engine.connect() as conn:
        tickers = [r[0] for r in conn.execute(
            text("SELECT ticker FROM stocks WHERE market IN ('KOSPI','KOSDAQ') AND is_active = true")
        )]

    updated = errors = 0
    headers = {"User-Agent": "Mozilla/5.0 (compatible; WaveReader/1.0)"}

    with httpx.Client(timeout=5, headers=headers) as client:
        for ticker in tickers:
            try:
                r = client.get(f"https://m.stock.naver.com/api/stock/{ticker}/basic")
                if r.status_code != 200:
                    continue
                data = r.json()
                price_str = data.get("closePrice", "").replace(",", "")
                if not price_str:
                    continue
                price = float(price_str)

                with engine.connect() as conn:
                    conn.execute(text("""
                        INSERT INTO ohlcv (time, ticker, timeframe, open, high, low, close, volume)
                        VALUES (:t, :tk, 'D', :p, :p, :p, :p, 0)
                        ON CONFLICT (time, ticker, timeframe) DO UPDATE SET
                            close  = EXCLUDED.close,
                            high   = GREATEST(ohlcv.high, EXCLUDED.close),
                            low    = LEAST(ohlcv.low,     EXCLUDED.close)
                    """), {"t": today_9am, "tk": ticker, "p": price})
                    conn.commit()
                updated += 1
            except Exception as e:
                logger.debug("realtime price %s: %s", ticker, e)
                errors += 1

    logger.info("update_krx_realtime_prices: %d updated, %d errors", updated, errors)

    # 현재 주봉·월봉에 실시간 가격 반영 (최근 14일만 재집계)
    if updated > 0:
        try:
            wm = _aggregate_krx_weekly_monthly(engine, tickers, days_back=14)
            logger.info("realtime W/M refresh: weekly=%d monthly=%d", wm["weekly"], wm["monthly"])
        except Exception as e:
            logger.warning("realtime W/M refresh failed: %s", e)

    return {"updated": updated, "errors": errors}


# ── KRX 주봉·월봉 백필 (누락된 기간 일괄 재집계) ─────────────────────────────

@celery.task(
    name="app.tasks.backfill_krx_weekly_monthly",
    autoretry_for=(Exception,),
    max_retries=2,
    default_retry_delay=300,
    retry_backoff=False,
)
def backfill_krx_weekly_monthly(days_back: int = 365):
    """KRX 전 종목의 주봉·월봉을 일봉에서 재집계 (누락 기간 복구용)."""
    from sqlalchemy import create_engine, text
    from app.config import settings

    engine = create_engine(settings.DATABASE_SYNC_URL)
    with engine.connect() as conn:
        tickers = [r[0] for r in conn.execute(
            text("SELECT ticker FROM stocks WHERE market IN ('KOSPI','KOSDAQ') AND is_active = true")
        )]

    logger.info("backfill_krx_weekly_monthly: %d tickers, %d days back", len(tickers), days_back)
    result = _aggregate_krx_weekly_monthly(engine, tickers, days_back=days_back)
    logger.info("backfill 완료: %s", result)
    return result


# ── 연간 실적/추정 수집 ────────────────────────────────────────────────────────

@celery.task(
    name="app.tasks.collect_annual_fundamentals",
    autoretry_for=(Exception,),
    max_retries=2,
    default_retry_delay=600,
    retry_backoff=False,
)
def collect_annual_fundamentals(ticker: str | None = None):
    """연간 실적(A) + 컨센서스 추정(E) 수집 및 DB 저장.

    1차: FnGuide 스크래핑 → PER/PBR/ROE/EPS + 손익 (A+E 모두)
    2차: DART API → 매출/영업이익/순이익/자산/자본 (A만, 수치 보완)

    Args:
        ticker: None이면 전체 활성 종목 처리
    """
    from sqlalchemy import create_engine, text
    from app.config import settings

    engine = create_engine(settings.DATABASE_SYNC_URL)

    if ticker:
        tickers = [ticker]
    else:
        with engine.connect() as conn:
            rows = conn.execute(
                text("SELECT ticker FROM stocks WHERE is_active = true AND market IN ('KOSPI', 'KOSDAQ')")
            ).fetchall()
        tickers = [r[0] for r in rows]

    logger.info(f"연간 펀더멘탈 수집 시작: {len(tickers)}개 종목")
    success, failed = 0, 0

    for t in tickers:
        try:
            _collect_and_save_annual(engine, t)
            success += 1
        except Exception as e:
            logger.error(f"연간 펀더멘탈 수집 실패 {t}: {e}")
            failed += 1

    logger.info(f"연간 펀더멘탈 완료: {success}성공 / {failed}실패")
    return {"success": success, "failed": failed, "total": len(tickers)}


def _collect_and_save_annual(engine, ticker: str) -> None:
    """FnGuide → DART 순서로 수집 후 annual_fundamentals UPSERT."""
    from data_pipeline.collectors.naver_scraper import scrape_annual_fundamentals
    from data_pipeline.collectors.dart_collector import collect_dart_annual
    from datetime import datetime
    from sqlalchemy import text

    # ── 1단계: FnGuide (A+E, PER/PBR/ROE/EPS 포함)
    fnguide_rows = scrape_annual_fundamentals(ticker)

    # ── 2단계: DART (최근 3개년 실적 — 재무제표 원본, 실패 시 Naver 데이터만 사용)
    current_year = datetime.now().year
    try:
        dart_rows = collect_dart_annual(ticker, years=[current_year - 2, current_year - 1, current_year])
    except Exception as dart_err:
        logger.debug("DART 수집 실패 %s (Naver만 사용): %s", ticker, dart_err)
        dart_rows = []

    # DART 데이터를 dict로 인덱싱 (ticker, fiscal_year, period_type)
    dart_index: dict[tuple, dict] = {}
    for row in dart_rows:
        key = (row["ticker"], row["fiscal_year"], row["period_type"])
        dart_index[key] = row

    # 단위 정규화: DART 원(₩) → 억원 (네이버와 단위 통일)
    # DART 손익계산서·재무상태표는 원 단위, 네이버는 억원 단위
    _HUNDRED_MILLION = 100_000_000
    for row in dart_rows:
        for field in ("revenue", "operating_profit", "net_income",
                      "total_assets", "total_equity", "total_liabilities"):
            if row.get(field) is not None:
                row[field] = round(row[field] / _HUNDRED_MILLION)

    # 네이버 행 기준 병합: DART 재무상태표(자산/자본/부채)만 보완
    # 손익(매출/영업이익/순이익)은 네이버 값 유지 — 단위 혼재 방지
    merged: list[dict] = []
    seen_keys: set[tuple] = set()

    for row in fnguide_rows:
        key = (row["ticker"], row["fiscal_year"], row["period_type"])
        dart = dart_index.get(key, {})

        if dart:
            # 재무상태표 항목만 DART로 보완 (네이버에 없는 데이터)
            for field in ("total_assets", "total_equity", "total_liabilities"):
                if dart.get(field) is not None and row.get(field) is None:
                    row[field] = dart[field]
            # DART가 계산한 파생 지표 중 네이버에 없는 것
            for field in ("roa",):
                if dart.get(field) is not None and row.get(field) is None:
                    row[field] = dart[field]
            row["source"] = "dart+naver"

        merged.append(row)
        seen_keys.add(key)

    # FnGuide에 없는 DART 행 추가 (E 없는 과거 연도)
    for row in dart_rows:
        key = (row["ticker"], row["fiscal_year"], row["period_type"])
        if key not in seen_keys:
            merged.append(row)

    if not merged:
        return

    with engine.connect() as conn:
        for row in merged:
            conn.execute(
                text("""
                    INSERT INTO annual_fundamentals (
                        id, ticker, fiscal_year, fiscal_month, period_type,
                        revenue, operating_profit, net_income,
                        total_assets, total_equity, total_liabilities,
                        eps, bps, dps,
                        per, pbr, psr,
                        roe, roa, operating_margin,
                        debt_ratio, dividend_yield,
                        source
                    ) VALUES (
                        gen_random_uuid(),
                        :ticker, :fiscal_year, :fiscal_month, :period_type,
                        :revenue, :operating_profit, :net_income,
                        :total_assets, :total_equity, :total_liabilities,
                        :eps, :bps, :dps,
                        :per, :pbr, :psr,
                        :roe, :roa, :operating_margin,
                        :debt_ratio, :dividend_yield,
                        :source
                    )
                    ON CONFLICT (ticker, fiscal_year, fiscal_month, period_type)
                    DO UPDATE SET
                        revenue          = COALESCE(EXCLUDED.revenue,           annual_fundamentals.revenue),
                        operating_profit = COALESCE(EXCLUDED.operating_profit,  annual_fundamentals.operating_profit),
                        net_income       = COALESCE(EXCLUDED.net_income,        annual_fundamentals.net_income),
                        total_assets     = COALESCE(EXCLUDED.total_assets,      annual_fundamentals.total_assets),
                        total_equity     = COALESCE(EXCLUDED.total_equity,      annual_fundamentals.total_equity),
                        total_liabilities= COALESCE(EXCLUDED.total_liabilities, annual_fundamentals.total_liabilities),
                        eps              = COALESCE(EXCLUDED.eps,               annual_fundamentals.eps),
                        bps              = COALESCE(EXCLUDED.bps,               annual_fundamentals.bps),
                        dps              = COALESCE(EXCLUDED.dps,               annual_fundamentals.dps),
                        per              = COALESCE(EXCLUDED.per,               annual_fundamentals.per),
                        pbr              = COALESCE(EXCLUDED.pbr,               annual_fundamentals.pbr),
                        psr              = COALESCE(EXCLUDED.psr,               annual_fundamentals.psr),
                        roe              = COALESCE(EXCLUDED.roe,               annual_fundamentals.roe),
                        roa              = COALESCE(EXCLUDED.roa,               annual_fundamentals.roa),
                        operating_margin = COALESCE(EXCLUDED.operating_margin,  annual_fundamentals.operating_margin),
                        debt_ratio       = COALESCE(EXCLUDED.debt_ratio,        annual_fundamentals.debt_ratio),
                        dividend_yield   = COALESCE(EXCLUDED.dividend_yield,    annual_fundamentals.dividend_yield),
                        source           = EXCLUDED.source
                """),
                {
                    "ticker":           row.get("ticker"),
                    "fiscal_year":      row.get("fiscal_year"),
                    "fiscal_month":     row.get("fiscal_month", 12),
                    "period_type":      row.get("period_type"),
                    "revenue":          row.get("revenue"),
                    "operating_profit": row.get("operating_profit"),
                    "net_income":       row.get("net_income"),
                    "total_assets":     row.get("total_assets"),
                    "total_equity":     row.get("total_equity"),
                    "total_liabilities":row.get("total_liabilities"),
                    "eps":              row.get("eps"),
                    "bps":              row.get("bps"),
                    "dps":              row.get("dps"),
                    "per":              row.get("per"),
                    "pbr":              row.get("pbr"),
                    "psr":              row.get("psr"),
                    "roe":              row.get("roe"),
                    "roa":              row.get("roa"),
                    "operating_margin": row.get("operating_margin"),
                    "debt_ratio":       row.get("debt_ratio"),
                    "dividend_yield":   row.get("dividend_yield"),
                    "source":           row.get("source", "dart"),
                },
            )
        conn.commit()

    logger.info(f"annual_fundamentals UPSERT 완료: {ticker} {len(merged)}개 행")


# ── KRX 시가총액 수집 (Naver Finance 목록 스크래핑) ──────────────────────

@celery.task(
    name="app.tasks.collect_krx_market_caps",
    autoretry_for=(Exception,),
    max_retries=2,
    default_retry_delay=300,
    retry_backoff=False,
)
def collect_krx_market_caps():
    """Naver Finance 시가총액 목록 페이지에서 KRX 전 종목 시가총액(억원 → 원)을 수집해
    fundamentals 테이블에 upsert한다.
    """
    import re as _re
    from datetime import datetime, timedelta, timezone as _tz
    from sqlalchemy import create_engine, text
    from app.config import settings
    import httpx

    _KST = _tz(timedelta(hours=9))
    today = datetime.now(_KST).date().isoformat()

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://finance.naver.com/",
    }

    engine = create_engine(settings.DATABASE_SYNC_URL)
    market_caps: dict[str, float] = {}

    with httpx.Client(timeout=15, headers=headers) as client:
        for sosok in (0, 1):           # 0=KOSPI, 1=KOSDAQ
            page = 1
            while True:
                try:
                    r = client.get(
                        "https://finance.naver.com/sise/sise_market_sum.naver",
                        params={"sosok": sosok, "page": page},
                    )
                    if r.status_code != 200:
                        break

                    html = r.content.decode("euc-kr", errors="replace")

                    # 종목코드: href에 code=XXXXXX 형태로 2회씩 등장
                    codes = _re.findall(r"code=(\d{6})", html)
                    tickers = codes[0::2]   # 짝수 인덱스 = 고유 티커
                    if not tickers:
                        break             # 빈 페이지 → 종료

                    # 숫자 컬럼: 1종목당 5개, 3번째(index 2)가 시가총액(억원)
                    nums = _re.findall(r'class="number">([0-9,]+)</td>', html)
                    mcaps_raw = nums[2::5]

                    for ticker, mcap_str in zip(tickers, mcaps_raw):
                        try:
                            mcap_eok = int(mcap_str.replace(",", ""))
                            market_caps[ticker] = float(mcap_eok) * 1e8  # 원화 환산
                        except ValueError:
                            pass

                    page += 1
                except Exception as e:
                    logger.debug("market_cap 수집 실패 sosok=%d page=%d: %s", sosok, page, e)
                    break

    if not market_caps:
        logger.warning("collect_krx_market_caps: 데이터 없음")
        return {"updated": 0}

    updated = 0
    batch = [{"date": today, "ticker": t, "mcap": v} for t, v in market_caps.items()]
    upsert_sql = text("""
        INSERT INTO fundamentals (date, ticker, market_cap)
        VALUES (:date, :ticker, :mcap)
        ON CONFLICT (date, ticker) DO UPDATE SET market_cap = EXCLUDED.market_cap
    """)
    chunk = 500
    with engine.connect() as conn:
        for i in range(0, len(batch), chunk):
            conn.execute(upsert_sql, batch[i: i + chunk])
            updated += len(batch[i: i + chunk])
        conn.commit()

    logger.info("collect_krx_market_caps: %d 종목 시가총액 저장 완료", updated)
    return {"updated": updated}


# ── Naver 블로그 '주식분석' + A~F단계 서브카테고리 수집 ─────────────────

_BLOG_RSS_URL = "https://rss.blog.naver.com/waverader.xml"

# Naver RSS <category> 태그 기준 수집 대상 카테고리
# (주식분석 = 부모, A~F단계 = 서브카테고리 — RSS엔 별도 category 값으로 노출됨)
_TARGET_CATEGORIES: frozenset[str] = frozenset({
    "주식분석", "A단계", "B단계", "C단계", "D단계", "E단계", "F단계",
})


# 제목/요약 키워드 → Academy 레벨 매핑 (앞쪽 규칙이 우선)
_LEVEL_KEYWORDS: list[tuple[int, list[str]]] = [
    (6, ["포트폴리오", "리밸런싱", "분산투자", "portfolio", "rebalancing"]),
    (5, ["배당", "eps", "dps", "roe", "roa", "부채비율", "dividend", "payout"]),
    (4, ["기업분석", "재무", "스크리너", "pbr", "per", "스크리닝", "fundamental", "screener"]),
    (3, ["대시보드", "필터", "프리셋", "dashboard", "filter", "preset", "스크린"]),
    (2, ["추세", "레짐", "ema", "이동평균", "regime", "trend"]),
    (1, ["파동", "타임프레임", "캔들", "봉차트", "wave", "timeframe", "candle"]),
    (0, ["입문", "시작", "가이드", "beginner", "quickstart", "guide"]),
]


def _classify_level(text: str) -> int | None:
    t = text.lower()
    for level, keywords in _LEVEL_KEYWORDS:
        if any(kw in t for kw in keywords):
            return level
    return None


@celery.task(
    name="app.tasks.fetch_blog_posts",
    autoretry_for=(Exception,),
    max_retries=3,
    default_retry_delay=300,
    retry_backoff=False,
)
def fetch_blog_posts():
    """Naver 블로그 주식분석·A~F단계 카테고리 RSS를 파싱해 blog_posts 테이블에 upsert."""
    import xml.etree.ElementTree as ET
    import re
    from datetime import timezone
    from email.utils import parsedate_to_datetime
    from sqlalchemy import create_engine, text
    from app.config import settings
    import httpx

    try:
        resp = httpx.get(
            _BLOG_RSS_URL, timeout=15, follow_redirects=True,
            headers={"User-Agent": "Mozilla/5.0 (compatible; WaveReader/1.0)"},
        )
        resp.raise_for_status()
        xml_text = resp.text
    except Exception as e:
        logger.error("RSS fetch failed: %s", e)
        return {"upserted": 0, "error": str(e)}

    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError as e:
        logger.error("RSS parse failed: %s", e)
        return {"upserted": 0, "error": str(e)}

    channel = root.find("channel")
    if channel is None:
        return {"upserted": 0, "error": "no channel element"}

    engine = create_engine(settings.DATABASE_SYNC_URL)
    upserted = 0
    skipped = 0

    with engine.connect() as conn:
        for item in channel.findall("item"):
            title_el = item.find("title")
            link_el  = item.find("link")
            guid_el  = item.find("guid")
            desc_el  = item.find("description")
            date_el  = item.find("pubDate")
            cat_el   = item.find("category")

            if title_el is None:
                continue

            # <category> 태그로 대상 카테고리 필터링
            cat_text = (cat_el.text or "").strip() if cat_el is not None else ""
            if cat_text not in _TARGET_CATEGORIES:
                skipped += 1
                continue

            title = (title_el.text or "").strip()

            url = (guid_el.text or "").strip() if guid_el is not None else ""
            if not url:
                url = (link_el.text or "").strip() if link_el is not None else ""
            url = re.sub(r"\?.*$", "", url).strip()
            if not url or not title:
                continue

            raw_desc = desc_el.text or "" if desc_el is not None else ""
            summary = re.sub(r"<[^>]+>", "", raw_desc).strip()[:200] or None

            thumb_match = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', raw_desc, re.I)
            thumbnail_url = thumb_match.group(1) if thumb_match else None

            published_at = None
            if date_el is not None and date_el.text:
                try:
                    published_at = parsedate_to_datetime(date_el.text.strip())
                    if published_at.tzinfo is None:
                        published_at = published_at.replace(tzinfo=timezone.utc)
                except Exception:
                    pass

            academy_level = _classify_level(title + " " + (summary or ""))

            conn.execute(text("""
                INSERT INTO blog_posts (url, title, summary, thumbnail_url, published_at, academy_level, fetched_at)
                VALUES (:url, :title, :summary, :thumb, :pub, :level, NOW())
                ON CONFLICT (url) DO UPDATE SET
                    title         = EXCLUDED.title,
                    summary       = EXCLUDED.summary,
                    thumbnail_url = EXCLUDED.thumbnail_url,
                    published_at  = EXCLUDED.published_at,
                    academy_level = EXCLUDED.academy_level,
                    fetched_at    = NOW()
            """), {
                "url": url, "title": title, "summary": summary,
                "thumb": thumbnail_url, "pub": published_at, "level": academy_level,
            })
            upserted += 1

        conn.commit()

    logger.info("fetch_blog_posts: %d upserted, %d skipped (타 카테고리)", upserted, skipped)
    return {"upserted": upserted, "skipped": skipped}


@celery.task(name="app.tasks.warm_dashboard_cache")
def warm_dashboard_cache():
    """대시보드 요약 캐시 워밍 — 주기 실행으로 사용자 무대기(무거운 집계를 미리 Redis에 저장)."""
    import asyncio

    from app.api.v1.dashboard import warm_cache

    try:
        n = asyncio.run(warm_cache())
        logger.info(f"Dashboard cache warmed: {n} stocks")
        return {"warmed": n}
    except Exception as e:
        logger.error(f"Dashboard cache warm failed: {e}")
        return {"warmed": 0, "error": str(e)}
