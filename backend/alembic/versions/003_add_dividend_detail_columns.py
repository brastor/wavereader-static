"""Add dividend detail columns: ex_dividend_date, last_dividend_date,
next_dividend_date, last_dividend_value, payout_ratio, dividend_frequency

Revision ID: 003
Revises: 002
Create Date: 2026-03-27
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "003"
down_revision: Union[str, None] = "002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("fundamentals", sa.Column("ex_dividend_date", sa.Date()))
    op.add_column("fundamentals", sa.Column("last_dividend_date", sa.Date()))
    op.add_column("fundamentals", sa.Column("next_dividend_date", sa.Date()))
    op.add_column("fundamentals", sa.Column("last_dividend_value", sa.Numeric(14, 2)))
    op.add_column("fundamentals", sa.Column("payout_ratio", sa.Numeric(8, 2)))
    op.add_column("fundamentals", sa.Column("dividend_frequency", sa.String(20)))


def downgrade() -> None:
    op.drop_column("fundamentals", "dividend_frequency")
    op.drop_column("fundamentals", "payout_ratio")
    op.drop_column("fundamentals", "last_dividend_value")
    op.drop_column("fundamentals", "next_dividend_date")
    op.drop_column("fundamentals", "last_dividend_date")
    op.drop_column("fundamentals", "ex_dividend_date")
