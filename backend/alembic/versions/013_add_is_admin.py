"""Add is_admin to users (admin 권한).

Revision ID: 013
Revises: 012
Create Date: 2026-06-18
"""

revision = "013"
down_revision = "012"
branch_labels = None
depends_on = None

import sqlalchemy as sa
from alembic import op


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("is_admin", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    # 초기 관리자 시드
    pass  # 정적 사이트에는 관리자 계정이 없다


def downgrade() -> None:
    op.drop_column("users", "is_admin")
