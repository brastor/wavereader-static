from datetime import datetime, date as _date, timedelta

from pydantic import BaseModel
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.analysis_result import EntryGrade

router = APIRouter()


class EntryGradeResponse(BaseModel):
    ticker: str
    graded_at: datetime
    grade: str
    tb_probability: float | None
    mtf_alignment: float | None
    explanation: str | None
    detail: dict | None

    model_config = {"from_attributes": True}


class GradeUpgradeItem(BaseModel):
    ticker: str
    name: str
    market: str | None   # KOSPI/KOSDAQ/NASDAQ/NYSE/AMEX/TSE
    grade: str        # 새 등급
    prev_grade: str   # 이전 등급
    grade_date: _date
    tb_probability: float | None
    mtf_alignment: float | None
    explanation: str | None


@router.get("/upgrades", response_model=list[GradeUpgradeItem])
async def get_grade_upgrades(
    date: str | None = Query(None, description="YYYY-MM-DD (KST). 기본: 오늘"),
    days: int = Query(1, ge=1, le=90, description="조회 기간(일). date 미지정 시 최근 N일"),
    db: AsyncSession = Depends(get_db),
):
    """일별 등급 상승 종목 리포트 (D→C / C→B / B→A).

    date 지정 시 해당 날짜만, 미지정 시 최근 days일을 반환한다.
    """
    _KST = timedelta(hours=9)

    # 날짜 범위 계산 (Python에서 처리)
    if date:
        try:
            d_end = datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            d_end = (datetime.utcnow() + _KST).date()
    else:
        d_end = (datetime.utcnow() + _KST).date()

    d_report_start = d_end - timedelta(days=days - 1)   # 리포트 범위 시작
    d_fetch_start  = d_report_start - timedelta(days=60) # 이전 등급 탐색용 여유

    # 날짜는 Python date 객체에서 생성되므로 SQL injection 위험 없음
    sql = f"""
        WITH ranked AS (
            SELECT
                ticker,
                (graded_at AT TIME ZONE 'Asia/Seoul')::date AS grade_date,
                grade, tb_probability, mtf_alignment, explanation,
                ROW_NUMBER() OVER (
                    PARTITION BY ticker, (graded_at AT TIME ZONE 'Asia/Seoul')::date
                    ORDER BY graded_at DESC
                ) AS rn
            FROM entry_grades
            WHERE graded_at >= '{d_fetch_start}'::date
              AND graded_at <  '{d_end}'::date + INTERVAL '2 days'
        ),
        daily_latest AS (
            SELECT ticker, grade_date, grade, tb_probability, mtf_alignment, explanation
            FROM ranked WHERE rn = 1
        ),
        with_prev AS (
            SELECT *,
                LAG(grade) OVER (PARTITION BY ticker ORDER BY grade_date) AS prev_grade
            FROM daily_latest
        )
        SELECT
            wp.ticker,
            COALESCE(s.name, wp.ticker) AS name,
            s.market AS market,
            wp.grade,
            wp.prev_grade,
            wp.grade_date,
            wp.tb_probability,
            wp.mtf_alignment,
            wp.explanation
        FROM with_prev wp
        LEFT JOIN stocks s ON s.ticker = wp.ticker
        WHERE wp.grade_date >= '{d_report_start}'
          AND wp.grade_date <= '{d_end}'
          AND wp.prev_grade IS NOT NULL
          AND (
            (wp.prev_grade = 'D' AND wp.grade IN ('C','B','A')) OR
            (wp.prev_grade = 'C' AND wp.grade IN ('B','A'))    OR
            (wp.prev_grade = 'B' AND wp.grade = 'A')
          )
        ORDER BY wp.grade_date DESC, wp.grade ASC, wp.tb_probability DESC NULLS LAST
    """
    result = await db.execute(text(sql))

    rows = result.mappings().all()
    return [GradeUpgradeItem(**dict(r)) for r in rows]


# 성과 추적 지평(거래일 기준)
PERF_HORIZONS = [1, 3, 5, 10, 20]


class UpgradePerfItem(BaseModel):
    ticker: str
    name: str
    market: str | None
    grade: str
    prev_grade: str
    grade_date: _date
    tb_probability: float | None
    mtf_alignment: float | None
    base_close: float | None          # 선정일 종가(기준가)
    returns: dict[str, float | None]  # 지평(거래일) -> 누적수익률
    latest_return: float | None       # 최신 종가 기준 수익률
    days_elapsed: int | None          # 선정 후 경과 거래일


class GradeSummary(BaseModel):
    grade: str
    count: int
    avg_return: dict[str, float | None]  # 지평 -> 평균 수익률
    win_rate: dict[str, float | None]    # 지평 -> 승률(0~1)


class UpgradePerformanceResponse(BaseModel):
    horizons: list[int]
    items: list[UpgradePerfItem]
    summary: list[GradeSummary]


@router.get("/upgrades/performance", response_model=UpgradePerformanceResponse)
async def get_upgrade_performance(
    date: str | None = Query(None, description="YYYY-MM-DD (KST). 기본: 오늘"),
    days: int = Query(1, ge=1, le=90, description="조회 기간(일). date 미지정 시 최근 N일"),
    db: AsyncSession = Depends(get_db),
):
    """등급 상승으로 리포트에 선정된 종목의 선정 이후 성과(누적수익률) 추적.

    선정일(등급이 오른 날) 종가를 기준가로, 이후 1/3/5/10/20 거래일 및 최신
    종가까지의 누적수익률을 계산한다. 아직 도래하지 않은 지평은 null.
    등급별 평균 수익률·승률 요약도 함께 반환한다.
    """
    _KST = timedelta(hours=9)

    if date:
        try:
            d_end = datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            d_end = (datetime.utcnow() + _KST).date()
    else:
        d_end = (datetime.utcnow() + _KST).date()

    d_report_start = d_end - timedelta(days=days - 1)
    d_fetch_start = d_report_start - timedelta(days=60)

    # 지평별 종가 서브쿼리 (base_rn + h)
    horizon_cols = ",\n".join(
        f"(SELECT close FROM bars bb WHERE bb.ticker = b.ticker AND bb.rn = b.base_rn + {h}) AS c{h}"
        for h in PERF_HORIZONS
    )

    # 날짜는 Python date 객체에서 생성되므로 SQL injection 위험 없음
    sql = f"""
        WITH ranked AS (
            SELECT
                ticker,
                (graded_at AT TIME ZONE 'Asia/Seoul')::date AS grade_date,
                grade, tb_probability, mtf_alignment,
                ROW_NUMBER() OVER (
                    PARTITION BY ticker, (graded_at AT TIME ZONE 'Asia/Seoul')::date
                    ORDER BY graded_at DESC
                ) AS rn
            FROM entry_grades
            WHERE graded_at >= '{d_fetch_start}'::date
              AND graded_at <  '{d_end}'::date + INTERVAL '2 days'
        ),
        daily_latest AS (
            SELECT ticker, grade_date, grade, tb_probability, mtf_alignment
            FROM ranked WHERE rn = 1
        ),
        with_prev AS (
            SELECT *,
                LAG(grade) OVER (PARTITION BY ticker ORDER BY grade_date) AS prev_grade
            FROM daily_latest
        ),
        upgrades AS (
            SELECT ticker, grade, prev_grade, grade_date, tb_probability, mtf_alignment
            FROM with_prev
            WHERE grade_date >= '{d_report_start}'
              AND grade_date <= '{d_end}'
              AND prev_grade IS NOT NULL
              AND (
                (prev_grade = 'D' AND grade IN ('C','B','A')) OR
                (prev_grade = 'C' AND grade IN ('B','A'))    OR
                (prev_grade = 'B' AND grade = 'A')
              )
        ),
        bars AS (
            SELECT ticker, (time AT TIME ZONE 'Asia/Seoul')::date AS d, close,
                ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY time) AS rn
            FROM ohlcv
            WHERE timeframe = 'D'
              AND ticker IN (SELECT DISTINCT ticker FROM upgrades)
              AND time >= '{d_report_start}'::date - INTERVAL '15 days'
        ),
        base AS (
            SELECT u.*,
                (SELECT b2.rn    FROM bars b2 WHERE b2.ticker = u.ticker AND b2.d <= u.grade_date ORDER BY b2.d DESC LIMIT 1) AS base_rn,
                (SELECT b2.close FROM bars b2 WHERE b2.ticker = u.ticker AND b2.d <= u.grade_date ORDER BY b2.d DESC LIMIT 1) AS base_close
            FROM upgrades u
        )
        SELECT
            b.ticker,
            COALESCE(s.name, b.ticker) AS name,
            s.market AS market,
            b.grade, b.prev_grade, b.grade_date,
            b.tb_probability, b.mtf_alignment,
            b.base_close,
            {horizon_cols},
            (SELECT bb.close FROM bars bb WHERE bb.ticker = b.ticker ORDER BY bb.rn DESC LIMIT 1) AS last_close,
            (SELECT MAX(bb.rn)  FROM bars bb WHERE bb.ticker = b.ticker) AS last_rn,
            b.base_rn
        FROM base b
        LEFT JOIN stocks s ON s.ticker = b.ticker
        ORDER BY b.grade_date DESC, b.grade ASC, b.tb_probability DESC NULLS LAST
    """
    result = await db.execute(text(sql))
    rows = result.mappings().all()

    def ret(base: float | None, px: float | None) -> float | None:
        if base is None or px is None or base == 0:
            return None
        return float(px) / float(base) - 1.0

    items: list[UpgradePerfItem] = []
    # 등급별 지평별 수익률 누적 (요약 계산용)
    agg: dict[str, dict[int, list[float]]] = {}

    for r in rows:
        base_close = float(r["base_close"]) if r["base_close"] is not None else None
        returns: dict[str, float | None] = {}
        for h in PERF_HORIZONS:
            rv = ret(base_close, r[f"c{h}"])
            returns[str(h)] = rv
            if rv is not None:
                agg.setdefault(r["grade"], {}).setdefault(h, []).append(rv)

        last_return = ret(base_close, r["last_close"])
        days_elapsed = (
            int(r["last_rn"] - r["base_rn"])
            if r["last_rn"] is not None and r["base_rn"] is not None
            else None
        )

        items.append(
            UpgradePerfItem(
                ticker=r["ticker"],
                name=r["name"],
                market=r["market"],
                grade=r["grade"],
                prev_grade=r["prev_grade"],
                grade_date=r["grade_date"],
                tb_probability=r["tb_probability"],
                mtf_alignment=r["mtf_alignment"],
                base_close=base_close,
                returns=returns,
                latest_return=last_return,
                days_elapsed=days_elapsed,
            )
        )

    summary: list[GradeSummary] = []
    for g in ("A", "B", "C"):
        g_items = [it for it in items if it.grade == g]
        if not g_items:
            continue
        avg_return: dict[str, float | None] = {}
        win_rate: dict[str, float | None] = {}
        for h in PERF_HORIZONS:
            vals = agg.get(g, {}).get(h, [])
            if vals:
                avg_return[str(h)] = sum(vals) / len(vals)
                win_rate[str(h)] = sum(1 for v in vals if v > 0) / len(vals)
            else:
                avg_return[str(h)] = None
                win_rate[str(h)] = None
        summary.append(
            GradeSummary(grade=g, count=len(g_items), avg_return=avg_return, win_rate=win_rate)
        )

    return UpgradePerformanceResponse(horizons=PERF_HORIZONS, items=items, summary=summary)


@router.get("/{ticker}", response_model=EntryGradeResponse | None)
async def get_entry_grade(ticker: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(EntryGrade)
        .where(EntryGrade.ticker == ticker)
        .order_by(EntryGrade.graded_at.desc())
        .limit(1)
    )
    grade = result.scalar_one_or_none()
    if not grade:
        return None
    return grade


@router.get("/{ticker}/history", response_model=list[EntryGradeResponse])
async def get_grade_history(
    ticker: str,
    limit: int = Query(30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(EntryGrade)
        .where(EntryGrade.ticker == ticker)
        .order_by(EntryGrade.graded_at.desc())
        .limit(limit)
    )
    return result.scalars().all()
