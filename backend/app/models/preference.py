from sqlalchemy import Boolean, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, unique=True)
    # 투자 성향: trend_follow(추세 추종) / contrarian(역발상) / balanced(균형)
    trading_style: Mapped[str] = mapped_column(String(20), default="balanced")
    # 기본 대시보드 필터
    default_market: Mapped[str] = mapped_column(String(10), default="all")
    default_grade_filter: Mapped[str] = mapped_column(String(20), default="")   # 쉼표 구분 "A,B"
    default_dir_filter: Mapped[str] = mapped_column(String(30), default="")     # 쉼표 구분 "bull,bear"
    default_min_agreement: Mapped[float] = mapped_column(default=0.0)
    notify_in_app: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_push: Mapped[bool] = mapped_column(Boolean, default=False)
