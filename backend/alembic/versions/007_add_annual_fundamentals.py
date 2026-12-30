"""Add annual_fundamentals table.

Revision ID: 007
Revises: 006
Create Date: 2026-04-16
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "007"
down_revision = "006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "annual_fundamentals",

        sa.Column("id",           UUID(as_uuid=True), primary_key=True,   server_default=sa.text("gen_random_uuid()")),
        sa.Column("ticker",       sa.String(20),       nullable=False),
        sa.Column("fiscal_year",  sa.Integer(),        nullable=False),
        sa.Column("fiscal_month", sa.Integer(),        nullable=False, server_default="12"),
        sa.Column("period_type",  sa.String(1),        nullable=False),   # A or E

        # 손익계산서
        sa.Column("revenue",          sa.Numeric(22, 0)),
        sa.Column("operating_profit", sa.Numeric(22, 0)),
        sa.Column("net_income",       sa.Numeric(22, 0)),

        # 재무상태표
        sa.Column("total_assets",      sa.Numeric(22, 0)),
        sa.Column("total_equity",      sa.Numeric(22, 0)),
        sa.Column("total_liabilities", sa.Numeric(22, 0)),

        # 주당 지표
        sa.Column("eps", sa.Numeric(14, 2)),
        sa.Column("bps", sa.Numeric(14, 2)),
        sa.Column("dps", sa.Numeric(14, 2)),

        # 밸류에이션
        sa.Column("per", sa.Numeric(10, 2)),
        sa.Column("pbr", sa.Numeric(10, 2)),
        sa.Column("psr", sa.Numeric(10, 2)),

        # 수익성
        sa.Column("roe",              sa.Numeric(8, 2)),
        sa.Column("roa",              sa.Numeric(8, 2)),
        sa.Column("operating_margin", sa.Numeric(8, 2)),

        # 안정성
        sa.Column("debt_ratio", sa.Numeric(10, 2)),

        # 배당
        sa.Column("dividend_yield", sa.Numeric(8, 2)),

        # 메타
        sa.Column("source", sa.String(20), nullable=False, server_default="dart"),
    )

    op.create_index("ix_annual_fundamental_ticker", "annual_fundamentals", ["ticker"])
    op.create_index("ix_annual_fundamental_year",   "annual_fundamentals", ["fiscal_year"])
    op.create_unique_constraint(
        "uq_annual_fundamental",
        "annual_fundamentals",
        ["ticker", "fiscal_year", "fiscal_month", "period_type"],
    )


def downgrade() -> None:
    op.drop_table("annual_fundamentals")
