"""Blog posts API — Naver 주식분석 카테고리 수집 결과 제공."""

import random
from datetime import date, datetime
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.blog import BlogPost

router = APIRouter()


class BlogPostResponse(BaseModel):
    id: int
    url: str
    title: str
    summary: str | None
    thumbnail_url: str | None
    published_at: datetime | None
    academy_level: int | None

    model_config = {"from_attributes": True}


@router.get("", response_model=list[BlogPostResponse])
async def list_blog_posts(
    limit: int = Query(5, ge=1, le=50),
    academy_level: int | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """날짜 기반 로테이션으로 매일 다른 블로그 포스트 목록 반환.
    전체 포스트 풀에서 오늘 날짜를 시드로 limit개를 균일하게 선택한다."""
    query = select(BlogPost)
    if academy_level is not None:
        query = query.where(BlogPost.academy_level == academy_level)
    query = query.order_by(BlogPost.id)
    result = await db.execute(query)
    all_posts = result.scalars().all()

    if not all_posts:
        return []
    if len(all_posts) <= limit:
        return list(all_posts)

    # 오늘 날짜를 정수 시드로 사용 → 같은 날 항상 동일, 매일 자동 교체
    today_seed = int(date.today().strftime("%Y%m%d"))
    rng = random.Random(today_seed)
    return rng.sample(all_posts, limit)
