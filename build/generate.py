"""정적 사이트용 데이터 생성.

빈 PostgreSQL에 universe.csv 종목을 넣고, 운영과 같은 코드로 수집·분석한 뒤
API 응답을 frontend/public/data/*.json 으로 저장한다.

필요한 환경변수: DATABASE_URL(asyncpg), DATABASE_SYNC_URL(psycopg2)
"""

import csv
import json
import logging
import os
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
OUT = ROOT / "frontend" / "public" / "data"
sys.path.insert(0, str(BACKEND))

import requests  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(message)s")
log = logging.getLogger("generate")

HISTORY_DAYS = 2000  # 월봉 EMA20 계산에 필요한 기간
MIN_SUCCESS_RATIO = 0.9  # 이보다 적게 수집되면 배포하지 않는다
KST = timezone(timedelta(hours=9))


def load_universe() -> list[dict]:
    limit = int(os.environ.get("TICKER_LIMIT", "0"))
    with open(ROOT / "build" / "universe.csv", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    if limit:  # 시험용: 시장별 앞에서 limit개
        seen: dict[str, int] = {}
        picked = []
        for r in rows:
            seen[r["market"]] = seen.get(r["market"], 0) + 1
            if seen[r["market"]] <= limit:
                picked.append(r)
        return picked
    return rows


def fetch_daily(row: dict) -> list[dict]:
    from data_pipeline.collectors import naver_world_collector as world

    now = datetime.now(KST)
    start = (now - timedelta(days=HISTORY_DAYS)).strftime("%Y%m%d")
    end = now.strftime("%Y%m%d")
    if row["market"] not in ("KOSPI", "KOSDAQ"):
        return world.resolve_and_fetch(row["ticker"], row["market"], start, end)[1]

    r = requests.get(
        f"https://api.stock.naver.com/chart/domestic/item/{row['ticker']}/day",
        headers=world._HEADERS,
        params={"startDateTime": start, "endDateTime": end},
        timeout=20,
    )
    r.raise_for_status()
    return [
        {
            "date": str(d["localDate"]),
            "open": d["openPrice"],
            "high": d["highPrice"],
            "low": d["lowPrice"],
            "close": d["closePrice"],
            "volume": int(d.get("accumulatedTradingVolume") or 0),
        }
        for d in r.json()
        if d.get("openPrice")  # 거래정지일은 시가가 0
    ]


def build_database(universe: list[dict]) -> None:
    from app import tasks

    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=BACKEND, check=True)
    engine = create_engine(os.environ["DATABASE_SYNC_URL"])
    with engine.begin() as conn:
        conn.execute(
            text("""
                INSERT INTO stocks (ticker, name, name_en, market, sector, sector_code, is_active)
                VALUES (:ticker, :name, NULLIF(:name_en, ''), :market,
                        NULLIF(:sector, ''), NULLIF(:sector_code, ''), true)
                ON CONFLICT (ticker) DO NOTHING
            """),
            universe,
        )

    def collect(row):
        try:
            return row, fetch_daily(row)
        except Exception as e:  # noqa: BLE001
            log.warning("수집 실패 %s: %s", row["ticker"], type(e).__name__)
            return row, []

    ok = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for row, daily in pool.map(collect, universe):
            if daily:
                tasks._save_naver_ohlcv(engine, row["ticker"], daily)
                ok.append(row)
    print(f"시세 수집 {len(ok)}/{len(universe)}")
    if len(ok) < len(universe) * MIN_SUCCESS_RATIO:
        raise SystemExit("수집 성공률이 낮아 중단한다. 이전 배포가 그대로 남는다.")

    for row in ok:
        tasks._run_inference_for_ticker(engine, row["ticker"])

    for row in ok:
        if row["market"] in ("KOSPI", "KOSDAQ"):
            try:
                tasks._collect_and_save_annual(engine, row["ticker"])
            except Exception as e:  # noqa: BLE001
                log.warning("재무 수집 실패 %s: %s", row["ticker"], type(e).__name__)

    # 부가 데이터는 실패해도 배포를 막지 않는다
    for name, job in (
        ("재무 지표", lambda: tasks._compute_kr_fundamentals_from_annual(
            engine, datetime.now(KST).strftime("%Y-%m-%d"))),
        ("경제지표", tasks.fetch_economic_calendar),
        ("블로그", tasks.fetch_blog_posts),
    ):
        try:
            job()
        except Exception as e:  # noqa: BLE001
            log.warning("%s 실패: %s: %s", name, type(e).__name__, str(e)[:200])


def export() -> None:
    from fastapi.testclient import TestClient

    from app.main import app

    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir(parents=True)

    def save(name: str, data) -> None:
        path = OUT / f"{name}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    with TestClient(app) as client:
        def get(url: str, required: bool = True):
            r = client.get(url)
            if r.status_code != 200:
                if required:
                    raise SystemExit(f"{url} -> {r.status_code}")
                return None
            return r.json()

        engine = create_engine(os.environ["DATABASE_SYNC_URL"])
        with engine.connect() as conn:
            tickers = [r[0] for r in conn.execute(text(
                "SELECT ticker FROM stocks s WHERE EXISTS "
                "(SELECT 1 FROM ohlcv o WHERE o.ticker = s.ticker) ORDER BY ticker"))]

        stocks = []
        for t in tickers:
            stock = get(f"/api/v1/stocks/{t}")
            stocks.append(stock)
            bundle = {
                "stock": stock,
                "wave": get(f"/api/v1/wave/{t}", False),
                "intraday": get(f"/api/v1/wave/{t}/intraday", False),
                "grade": get(f"/api/v1/grade/{t}", False),
                "grade_history": get(f"/api/v1/grade/{t}/history?limit=30", False),
                "annual": get(f"/api/v1/fundamentals/{t}/annual", False),
            }
            for tf in ("D", "W", "M"):
                bundle[f"ohlcv_{tf}"] = get(f"/api/v1/stocks/{t}/ohlcv?timeframe={tf}&limit=200", False)
                bundle[f"history_{tf}"] = get(f"/api/v1/wave/{t}/history?timeframe={tf}&limit=30", False)
                bundle[f"oscillator_{tf}"] = get(f"/api/v1/wave/{t}/oscillator?timeframe={tf}&limit=200", False)
                bundle[f"scenario_{tf}"] = get(f"/api/v1/scenarios/{t}?timeframe={tf}", False)
            save(f"stock/{t}", bundle)

        save("stocks", stocks)
        save("dashboard", get("/api/v1/dashboard/summary?limit=5000"))
        save("screener", get("/api/v1/fundamentals/screener?limit=5000", False))
        save("economic", get("/api/v1/economic-calendar", False) or [])
        blog = []
        for level in (None, 0, 1, 2, 3, 4, 5, 6):
            query = "" if level is None else f"&academy_level={level}"
            blog += get(f"/api/v1/blog?limit=50{query}", False) or []
        save("blog", list({p["id"]: p for p in blog}.values()))
        save("meta", {"generated_at": datetime.now(KST).isoformat(timespec="minutes"), "count": len(stocks)})
    print(f"내보내기 완료: {len(stocks)}종목")


if __name__ == "__main__":
    build_database(load_universe())
    export()
