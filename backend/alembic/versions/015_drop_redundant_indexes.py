"""중복 인덱스 삭제 — 다른 인덱스의 앞부분과 겹쳐 디스크만 차지한다.

Revision ID: 015
Revises: 014
Create Date: 2026-12-28
"""

revision = "015"
down_revision = "014"
branch_labels = None
depends_on = None

from alembic import op


def upgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_wave_analysis_ticker")
    op.execute("DROP INDEX IF EXISTS ix_entry_grades_ticker")
    op.execute("DROP INDEX IF EXISTS ix_ohlcv_ticker_timeframe")


def downgrade() -> None:
    op.execute("CREATE INDEX IF NOT EXISTS ix_wave_analysis_ticker ON wave_analysis (ticker)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_entry_grades_ticker ON entry_grades (ticker)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_ohlcv_ticker_timeframe ON ohlcv (ticker, timeframe)")
