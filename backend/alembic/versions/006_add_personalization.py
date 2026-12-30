"""Add watchlist and user_preferences tables.

Revision ID: 006
Revises: 005
Create Date: 2026-04-16
"""

from alembic import op
import sqlalchemy as sa

revision = "006"
down_revision = "005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "watchlist_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("ticker", sa.String(10), nullable=False),
        sa.Column("added_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_watchlist_items_user_id", "watchlist_items", ["user_id"])
    op.create_unique_constraint("uq_watchlist_user_ticker", "watchlist_items", ["user_id", "ticker"])

    op.create_table(
        "user_preferences",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False, unique=True),
        sa.Column("trading_style", sa.String(20), nullable=False, server_default="balanced"),
        sa.Column("default_market", sa.String(10), nullable=False, server_default="all"),
        sa.Column("default_grade_filter", sa.String(20), nullable=False, server_default=""),
        sa.Column("default_dir_filter", sa.String(30), nullable=False, server_default=""),
        sa.Column("default_min_agreement", sa.Float(), nullable=False, server_default="0"),
    )
    op.create_index("ix_user_preferences_user_id", "user_preferences", ["user_id"])


def downgrade() -> None:
    op.drop_table("watchlist_items")
    op.drop_table("user_preferences")
