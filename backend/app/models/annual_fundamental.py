"""연간 기업 실적 및 컨센서스 추정 모델.

period_type:
    'A' — Actual  : 공시된 실제 결산 실적 (DART 또는 FnGuide)
    'E' — Estimate : 증권사 애널리스트 컨센서스 추정치 (FnGuide)

source:
    'dart'    — DART OpenAPI (실적만)
    'fnguide' — FnGuide 스크래핑 (실적 + 추정치)
"""

import uuid
from sqlalchemy import (
    Column, String, Integer, Numeric, UniqueConstraint, Index,
)
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base


class AnnualFundamental(Base):
    __tablename__ = "annual_fundamentals"
    __table_args__ = (
        UniqueConstraint(
            "ticker", "fiscal_year", "fiscal_month", "period_type",
            name="uq_annual_fundamental",
        ),
        Index("ix_annual_fundamental_ticker", "ticker"),
        Index("ix_annual_fundamental_year", "fiscal_year"),
        {"extend_existing": True},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ticker       = Column(String(20), nullable=False)
    fiscal_year  = Column(Integer,    nullable=False)   # 회계연도 (예: 2024)
    fiscal_month = Column(Integer,    nullable=False, default=12)  # 결산월 (보통 12)
    period_type  = Column(String(1),  nullable=False)   # 'A' or 'E'

    # ── 손익계산서 (단위: 원 / DART, 억 원 / FnGuide — source 확인)
    revenue          = Column(Numeric(22, 0))  # 매출액
    operating_profit = Column(Numeric(22, 0))  # 영업이익
    net_income       = Column(Numeric(22, 0))  # 당기순이익

    # ── 재무상태표
    total_assets      = Column(Numeric(22, 0))  # 자산총계
    total_equity      = Column(Numeric(22, 0))  # 자본총계
    total_liabilities = Column(Numeric(22, 0))  # 부채총계

    # ── 주당 지표
    eps = Column(Numeric(14, 2))   # 주당순이익 (원)
    bps = Column(Numeric(14, 2))   # 주당순자산 (원)
    dps = Column(Numeric(14, 2))   # 주당배당금 (원)

    # ── 밸류에이션 배수
    per = Column(Numeric(10, 2))   # Price-to-Earnings
    pbr = Column(Numeric(10, 2))   # Price-to-Book
    psr = Column(Numeric(10, 2))   # Price-to-Sales

    # ── 수익성 비율 (%)
    roe              = Column(Numeric(8, 2))   # 자기자본이익률
    roa              = Column(Numeric(8, 2))   # 총자산이익률
    operating_margin = Column(Numeric(8, 2))   # 영업이익률

    # ── 안정성 비율 (%)
    debt_ratio = Column(Numeric(10, 2))   # 부채비율

    # ── 배당
    dividend_yield = Column(Numeric(8, 2))   # 배당수익률 (%)

    # ── 메타
    source = Column(String(20), nullable=False, default="dart")
    # 'dart' | 'fnguide'
