"""Add page_views table for analytics.

Revision ID: 009
Revises: 008
Create Date: 2026-04-24
"""

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


def upgrade() -> None:
    op.create_table(
        "page_views",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("path", sa.String(255), nullable=False),
        sa.Column("viewed_at", sa.DateTime, nullable=False),
        sa.Column("session_id", sa.String(64), nullable=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
    )
    op.create_index("ix_page_views_path", "page_views", ["path"])
    op.create_index("ix_page_views_viewed_at", "page_views", ["viewed_at"])


def downgrade() -> None:
    op.drop_index("ix_page_views_viewed_at", "page_views")
    op.drop_index("ix_page_views_path", "page_views")
    op.drop_table("page_views")
