"""Add name_en column to stocks table

Revision ID: 005
Revises: 004
Create Date: 2026-04-10
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "005"
down_revision: Union[str, None] = "004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("stocks", sa.Column("name_en", sa.String(100), nullable=True))


def downgrade() -> None:
    op.drop_column("stocks", "name_en")
