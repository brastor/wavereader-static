"""Add fundamentals table for PER, PBR, ROE, balance sheet data

Revision ID: 002
Revises: 001
Create Date: 2026-03-27
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "fundamentals",
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("ticker", sa.String(10), nullable=False),
        # Valuation
        sa.Column("per", sa.Numeric(10, 2)),
        sa.Column("pbr", sa.Numeric(10, 2)),
        sa.Column("psr", sa.Numeric(10, 2)),
        sa.Column("eps", sa.Numeric(14, 2)),
        sa.Column("bps", sa.Numeric(14, 2)),
        sa.Column("dps", sa.Numeric(14, 2)),
        sa.Column("dividend_yield", sa.Numeric(6, 2)),
        # Profitability
        sa.Column("roe", sa.Numeric(8, 2)),
        sa.Column("roa", sa.Numeric(8, 2)),
        sa.Column("operating_margin", sa.Numeric(8, 2)),
        # Stability
        sa.Column("debt_ratio", sa.Numeric(10, 2)),
        sa.Column("current_ratio", sa.Numeric(10, 2)),
        sa.Column("reserve_ratio", sa.Numeric(10, 2)),
        # Scale
        sa.Column("market_cap", sa.BigInteger()),
        sa.Column("revenue", sa.BigInteger()),
        sa.Column("operating_profit", sa.BigInteger()),
        sa.Column("net_income", sa.BigInteger()),
        sa.PrimaryKeyConstraint("date", "ticker"),
    )
    op.create_index("ix_fundamentals_ticker", "fundamentals", ["ticker"])


def downgrade() -> None:
    op.drop_index("ix_fundamentals_ticker", "fundamentals")
    op.drop_table("fundamentals")
