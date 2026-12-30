"""Dashboard 성능 인덱스 — 최신 행 조회 가속(DISTINCT ON / window early-stop).

Revision ID: 014
Revises: 013
Create Date: 2026-06-19
"""

revision = "014"
down_revision = "013"
branch_labels = None
depends_on = None

from alembic import op


def upgrade() -> None:
    # wave_analysis: DISTINCT ON (ticker, timeframe) ORDER BY analyzed_at DESC 의 SkipScan 가속
    #   (기존 인덱스는 (ticker, analyzed_at, timeframe) 순이라 960만 행 풀정렬 → 11초 병목)
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_wave_ticker_tf_analyzed "
        "ON wave_analysis (ticker, timeframe, analyzed_at DESC)"
    )
    # ohlcv: 최신/직전 종가(per ticker) 조회 가속
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_ohlcv_ticker_tf_time "
        "ON ohlcv (ticker, timeframe, time DESC)"
    )
    # entry_grades: DISTINCT ON (ticker) ORDER BY graded_at DESC
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_grades_ticker_graded "
        "ON entry_grades (ticker, graded_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_grades_ticker_graded")
    op.execute("DROP INDEX IF EXISTS ix_ohlcv_ticker_tf_time")
    op.execute("DROP INDEX IF EXISTS ix_wave_ticker_tf_analyzed")
