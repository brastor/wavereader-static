"""Add notify_interval column to alert_configs.

Revision ID: 010
Revises: 009
Create Date: 2026-04-28
"""

revision = "010"
down_revision = "009"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


def upgrade() -> None:
    op.add_column(
        "alert_configs",
        sa.Column(
            "notify_interval",
            sa.String(20),
            nullable=False,
            server_default="on_change",
        ),
    )


def downgrade() -> None:
    op.drop_column("alert_configs", "notify_interval")
