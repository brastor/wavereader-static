"""Reset blog_posts to Naver 주식분석 category only.

Revision ID: 012
Revises: 011
Create Date: 2026-05-28
"""

revision = "012"
down_revision = "011"
branch_labels = None
depends_on = None

from alembic import op


def upgrade() -> None:
    # 카테고리 필터 전환 전 수집된 전체-카테고리 포스트를 제거.
    # 다음 fetch_blog_posts Celery 실행 시 주식분석 카테고리만 재수집됨.
    op.execute("TRUNCATE TABLE blog_posts RESTART IDENTITY")


def downgrade() -> None:
    pass
