"""Initial schema - stocks, ohlcv, supply_demand, wave_analysis, entry_grades, users, alerts

Revision ID: 001
Revises:
Create Date: 2026-03-26
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # stocks
    op.create_table(
        "stocks",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("ticker", sa.String(10), unique=True, nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("market", sa.String(10), nullable=False),
        sa.Column("sector", sa.String(50)),
        sa.Column("sector_code", sa.String(10)),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # ohlcv
    op.create_table(
        "ohlcv",
        sa.Column("time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ticker", sa.String(10), nullable=False),
        sa.Column("timeframe", sa.String(10), nullable=False),
        sa.Column("open", sa.Numeric(12, 2), nullable=False),
        sa.Column("high", sa.Numeric(12, 2), nullable=False),
        sa.Column("low", sa.Numeric(12, 2), nullable=False),
        sa.Column("close", sa.Numeric(12, 2), nullable=False),
        sa.Column("volume", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("time", "ticker", "timeframe"),
    )
    op.create_index("ix_ohlcv_ticker_timeframe", "ohlcv", ["ticker", "timeframe"])

    # supply_demand
    op.create_table(
        "supply_demand",
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("ticker", sa.String(10), nullable=False),
        sa.Column("foreign_net", sa.BigInteger()),
        sa.Column("inst_net", sa.BigInteger()),
        sa.Column("retail_net", sa.BigInteger()),
        sa.Column("short_volume", sa.BigInteger()),
        sa.Column("short_balance", sa.BigInteger()),
        sa.PrimaryKeyConstraint("date", "ticker"),
    )

    # wave_analysis
    op.create_table(
        "wave_analysis",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("ticker", sa.String(10), nullable=False, index=True),
        sa.Column("analyzed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("timeframe", sa.String(10), nullable=False),
        sa.Column("regime_score", sa.Numeric(4, 3)),
        sa.Column("direction", sa.String(10)),
        sa.Column("confidence", sa.Numeric(4, 3)),
        sa.Column("sr_levels", sa.JSON()),
        sa.Column("chain_output", sa.JSON()),
        sa.UniqueConstraint("ticker", "analyzed_at", "timeframe"),
    )

    # entry_grades
    op.create_table(
        "entry_grades",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("ticker", sa.String(10), nullable=False, index=True),
        sa.Column("graded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("grade", sa.String(1), nullable=False),
        sa.Column("tb_probability", sa.Numeric(4, 3)),
        sa.Column("mtf_alignment", sa.Numeric(4, 3)),
        sa.Column("explanation", sa.Text()),
        sa.Column("detail", sa.JSON()),
        sa.UniqueConstraint("ticker", "graded_at"),
    )

    # users
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(255), unique=True, nullable=False),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("name", sa.String(100)),
        sa.Column("plan", sa.String(20), server_default="free"),
        sa.Column("plan_expires_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # alert_configs
    op.create_table(
        "alert_configs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id")),
        sa.Column("ticker", sa.String(10), nullable=False),
        sa.Column("alert_type", sa.String(30), nullable=False),
        sa.Column("threshold", sa.JSON()),
        sa.Column("channel", sa.String(20), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true")),
    )

    # alert_history
    op.create_table(
        "alert_history",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id")),
        sa.Column("ticker", sa.String(10)),
        sa.Column("alert_type", sa.String(30)),
        sa.Column("message", sa.Text()),
        sa.Column("sent_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("is_read", sa.Boolean(), server_default=sa.text("false")),
    )


def downgrade() -> None:
    op.drop_table("alert_history")
    op.drop_table("alert_configs")
    op.drop_table("users")
    op.drop_table("entry_grades")
    op.drop_table("wave_analysis")
    op.drop_table("supply_demand")
    op.drop_index("ix_ohlcv_ticker_timeframe", "ohlcv")
    op.drop_table("ohlcv")
    op.drop_table("stocks")
