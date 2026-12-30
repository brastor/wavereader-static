"""경제지표 캘린더 API — ForexFactory 데이터 기반."""

from datetime import date, timedelta
from pydantic import BaseModel
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

router = APIRouter()


class EconomicEventResponse(BaseModel):
    id: int
    event_date: date
    event_time: str | None
    country: str
    title: str
    impact: str | None
    forecast: str | None
    previous: str | None
    actual: str | None


@router.get("", response_model=list[EconomicEventResponse])
async def get_economic_calendar(
    from_date: date = Query(default=None),
    to_date: date = Query(default=None),
    impact: str | None = Query(default=None, description="High / Medium / Low"),
    country: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    if not from_date:
        from_date = date.today() - timedelta(days=7)
    if not to_date:
        to_date = date.today() + timedelta(days=7)

    filters = ["event_date BETWEEN :from_date AND :to_date"]
    params: dict = {"from_date": from_date, "to_date": to_date}

    if impact:
        filters.append("LOWER(impact) = LOWER(:impact)")
        params["impact"] = impact
    if country:
        filters.append("UPPER(country) = UPPER(:country)")
        params["country"] = country

    where = " AND ".join(filters)
    result = await db.execute(text(f"""
        SELECT id, event_date, event_time, country, title, impact, forecast, previous, actual
        FROM economic_events
        WHERE {where}
        ORDER BY event_date ASC, impact DESC, event_time ASC
    """), params)

    rows = result.fetchall()
    return [
        EconomicEventResponse(
            id=r[0], event_date=r[1], event_time=r[2], country=r[3],
            title=r[4], impact=r[5], forecast=r[6], previous=r[7], actual=r[8],
        )
        for r in rows
    ]


@router.post("/refresh")
async def refresh_calendar(db: AsyncSession = Depends(get_db)):
    """즉시 ForexFactory 데이터 갱신 (수동 트리거)."""
    from app.tasks import fetch_economic_calendar
    task = fetch_economic_calendar.delay()
    return {"task_id": task.id, "status": "queued"}
