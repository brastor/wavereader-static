"""Page view tracking and admin analytics."""

from datetime import datetime, timezone
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_admin
from app.core.database import get_db
from app.models.analytics import PageView
from app.models.user import User

router = APIRouter()

# 경로 → 서비스 분류 (3개 서비스 통합 집계용)
_SERVICE_CASE = """
    CASE
        WHEN path LIKE '/echo%'   THEN 'EchoFlow'
        WHEN path LIKE '/wiki%'   THEN '수다위키'
        WHEN path LIKE '/portal%' THEN '포털'
        ELSE 'WaveReader'
    END
"""


class PageViewCreate(BaseModel):
    path: str
    session_id: str | None = None


# ── Public: record a page view ───────────────────────────

@router.post("/pageview", status_code=204)
async def record_pageview(
    req: PageViewCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
):
    path = req.path[:255]
    if not path.startswith("/"):
        return
    pv = PageView(
        path=path,
        viewed_at=datetime.now(timezone.utc).replace(tzinfo=None),
        session_id=req.session_id,
        user_id=current_user.id if current_user else None,
    )
    db.add(pv)
    await db.commit()


# ── Admin: statistics dashboard ──────────────────────────

@router.get("/stats")
async def get_stats(
    days: int = 30,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    # 서비스별 집계 (WaveReader / EchoFlow / 수다위키 / 포털)
    service_result = await db.execute(text(f"""
        SELECT
            {_SERVICE_CASE} AS service,
            COUNT(*) AS views,
            COUNT(DISTINCT COALESCE(session_id, CAST(user_id AS TEXT), 'anon')) AS sessions
        FROM page_views
        WHERE viewed_at >= CURRENT_DATE - :days * INTERVAL '1 day'
        GROUP BY service
        ORDER BY views DESC
    """), {"days": days})

    # Daily page views + unique sessions
    daily_result = await db.execute(text("""
        SELECT
            viewed_at::date AS day,
            COUNT(*) AS views,
            COUNT(DISTINCT COALESCE(session_id, CAST(user_id AS TEXT), 'anon')) AS sessions
        FROM page_views
        WHERE viewed_at >= CURRENT_DATE - :days * INTERVAL '1 day'
        GROUP BY day
        ORDER BY day
    """), {"days": days})

    # Top pages
    pages_result = await db.execute(text("""
        SELECT
            path,
            COUNT(*) AS views,
            COUNT(DISTINCT COALESCE(session_id, CAST(user_id AS TEXT), 'anon')) AS sessions
        FROM page_views
        WHERE viewed_at >= CURRENT_DATE - :days * INTERVAL '1 day'
        GROUP BY path
        ORDER BY views DESC
        LIMIT 20
    """), {"days": days})

    # Total users + daily signups
    user_daily_result = await db.execute(text("""
        SELECT
            created_at::date AS day,
            COUNT(*) AS signups
        FROM users
        WHERE created_at >= CURRENT_DATE - :days * INTERVAL '1 day'
        GROUP BY day
        ORDER BY day
    """), {"days": days})

    user_total_result = await db.execute(text("""
        SELECT
            COUNT(*) AS total,
            COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE - 7 * INTERVAL '1 day') AS last_7d,
            COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE - 30 * INTERVAL '1 day') AS last_30d
        FROM users
    """))

    # Recent users
    recent_users_result = await db.execute(text("""
        SELECT id, email, name, created_at
        FROM users
        ORDER BY created_at DESC
        LIMIT 20
    """))

    service_rows = service_result.fetchall()
    daily_rows = daily_result.fetchall()
    page_rows = pages_result.fetchall()
    user_daily_rows = user_daily_result.fetchall()
    user_total_row = user_total_result.fetchone()
    recent_users = recent_users_result.fetchall()

    return {
        "services": [
            {"service": r[0], "views": r[1], "sessions": r[2]}
            for r in service_rows
        ],
        "daily": [
            {"date": str(r[0]), "views": r[1], "sessions": r[2]}
            for r in daily_rows
        ],
        "pages": [
            {"path": r[0], "views": r[1], "sessions": r[2]}
            for r in page_rows
        ],
        "total_views": sum(r[1] for r in daily_rows),
        "total_sessions": sum(r[2] for r in daily_rows),
        "users": {
            "total": user_total_row[0] if user_total_row else 0,
            "last_7d": user_total_row[1] if user_total_row else 0,
            "last_30d": user_total_row[2] if user_total_row else 0,
            "daily": [{"date": str(r[0]), "signups": r[1]} for r in user_daily_rows],
            "recent": [
                {"id": r[0], "email": r[1], "name": r[2], "created_at": str(r[3])}
                for r in recent_users
            ],
        },
    }
