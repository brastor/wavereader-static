from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class WaveAnalysis(Base):
    __tablename__ = "wave_analysis"
    __table_args__ = (UniqueConstraint("ticker", "analyzed_at", "timeframe"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    ticker: Mapped[str] = mapped_column(String(10), nullable=False)
    analyzed_at: Mapped[datetime] = mapped_column(nullable=False)
    timeframe: Mapped[str] = mapped_column(String(10), nullable=False)  # M / W / D / 60m / 15m / 5m
    regime_score: Mapped[Decimal | None] = mapped_column(Numeric(4, 3))  # -1.000 ~ +1.000
    direction: Mapped[str | None] = mapped_column(String(10))  # bull / bear / neutral
    confidence: Mapped[Decimal | None] = mapped_column(Numeric(4, 3))  # 0.000 ~ 1.000
    sr_levels: Mapped[dict | None] = mapped_column(JSON)
    chain_output: Mapped[dict | None] = mapped_column(JSON)


class EntryGrade(Base):
    __tablename__ = "entry_grades"
    __table_args__ = (UniqueConstraint("ticker", "graded_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    ticker: Mapped[str] = mapped_column(String(10), nullable=False)
    graded_at: Mapped[datetime] = mapped_column(nullable=False)
    grade: Mapped[str] = mapped_column(String(1), nullable=False)  # A / B / C / D
    tb_probability: Mapped[Decimal | None] = mapped_column(Numeric(4, 3))
    mtf_alignment: Mapped[Decimal | None] = mapped_column(Numeric(4, 3))
    explanation: Mapped[str | None] = mapped_column(Text)
    detail: Mapped[dict | None] = mapped_column(JSON)
