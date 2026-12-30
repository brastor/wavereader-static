"""Fundamental financial data model — PER, PBR, ROE, balance sheet ratios, etc."""

from sqlalchemy import Column, String, Date, Numeric, BigInteger, Text
from sqlalchemy.orm import declarative_base
from app.core.database import Base


class Fundamental(Base):
    __tablename__ = "fundamentals"
    __table_args__ = {"extend_existing": True}

    date = Column(Date, primary_key=True)
    ticker = Column(String(10), primary_key=True)

    # Valuation
    per = Column(Numeric(10, 2))       # Price-to-Earnings
    pbr = Column(Numeric(10, 2))       # Price-to-Book
    psr = Column(Numeric(10, 2))       # Price-to-Sales
    eps = Column(Numeric(14, 2))       # Earnings Per Share
    bps = Column(Numeric(14, 2))       # Book value Per Share
    dps = Column(Numeric(14, 2))       # Dividend Per Share
    dividend_yield = Column(Numeric(6, 2))  # %

    # Profitability
    roe = Column(Numeric(8, 2))        # Return on Equity %
    roa = Column(Numeric(8, 2))        # Return on Assets %
    operating_margin = Column(Numeric(8, 2))  # %

    # Stability
    debt_ratio = Column(Numeric(10, 2))      # 부채비율 %
    current_ratio = Column(Numeric(10, 2))   # 유동비율 %
    reserve_ratio = Column(Numeric(10, 2))   # 유보율 %

    # Dividend detail
    ex_dividend_date = Column(Date)              # 배당락일
    last_dividend_date = Column(Date)            # 직전 배당일 (실제 지급일)
    next_dividend_date = Column(Date)            # 예정 배당일 (다음 지급 예정일)
    last_dividend_value = Column(Numeric(14, 2)) # 직전 지급 배당금 (원/주)
    payout_ratio = Column(Numeric(8, 2))         # 배당성향 %
    dividend_frequency = Column(String(20))      # 배당주기: annual / semi-annual / quarterly

    # Scale
    market_cap = Column(BigInteger)          # 시가총액 (원)
    revenue = Column(BigInteger)             # 매출액
    operating_profit = Column(BigInteger)    # 영업이익
    net_income = Column(BigInteger)          # 당기순이익
