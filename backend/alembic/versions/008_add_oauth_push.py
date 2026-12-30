"""Add OAuth accounts, push subscriptions, and notification preferences.

Revision ID: 008
Revises: 007
Create Date: 2026-04-24
"""

revision = "008"
down_revision = "007"
branch_labels = None
depends_on = None

from alembic import op
import sqlalchemy as sa


def upgrade() -> None:
    # hashed_password nullable (OAuth users have no password)
    op.alter_column("users", "hashed_password", nullable=True)

    # OAuth provider accounts
    op.create_table(
        "oauth_accounts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider", sa.String(20), nullable=False),
        sa.Column("provider_id", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.UniqueConstraint("provider", "provider_id"),
    )
    op.create_index("ix_oauth_accounts_user_id", "oauth_accounts", ["user_id"])

    # Browser push subscriptions
    op.create_table(
        "push_subscriptions",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("endpoint", sa.Text, nullable=False),
        sa.Column("p256dh", sa.String(500), nullable=False),
        sa.Column("auth", sa.String(100), nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
    )
    op.create_index("ix_push_subscriptions_user_id", "push_subscriptions", ["user_id"])

    # Notification preferences
    op.add_column("user_preferences", sa.Column("notify_in_app", sa.Boolean, nullable=False, server_default="true"))
    op.add_column("user_preferences", sa.Column("notify_push", sa.Boolean, nullable=False, server_default="false"))


def downgrade() -> None:
    op.drop_column("user_preferences", "notify_push")
    op.drop_column("user_preferences", "notify_in_app")
    op.drop_index("ix_push_subscriptions_user_id", "push_subscriptions")
    op.drop_table("push_subscriptions")
    op.drop_index("ix_oauth_accounts_user_id", "oauth_accounts")
    op.drop_table("oauth_accounts")
    op.alter_column("users", "hashed_password", nullable=False)
