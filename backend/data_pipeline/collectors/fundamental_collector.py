"""Fundamental data collector using pykrx.

Collects PER, PBR, EPS, BPS, dividend yield, and related financial ratios
from KRX for Korean stocks.
"""

import logging
from datetime import datetime, timedelta

import pandas as pd

logger = logging.getLogger(__name__)


def collect_fundamentals(ticker: str, start_date: str, end_date: str | None = None) -> pd.DataFrame:
    """Collect fundamental data (PER, PBR, EPS, BPS, DIV) for a single stock.

    Args:
        ticker: KRX stock ticker (e.g., '005930')
        start_date: Start date 'YYYYMMDD'
        end_date: End date 'YYYYMMDD' (defaults to today)

    Returns:
        DataFrame with columns: date, ticker, per, pbr, eps, bps, dps, dividend_yield
    """
    try:
        from pykrx import stock as pykrx_stock

        if end_date is None:
            end_date = datetime.now().strftime("%Y%m%d")

        df = pykrx_stock.get_market_fundamental_by_date(start_date, end_date, ticker)
        if df.empty:
            logger.warning(f"No fundamental data for {ticker}")
            return pd.DataFrame()

        df = df.reset_index()
        df = df.rename(columns={
            "날짜": "date",
            "BPS": "bps",
            "PER": "per",
            "PBR": "pbr",
            "EPS": "eps",
            "DIV": "dividend_yield",
            # DPS는 pykrx에서 수집하지 않음.
            # pykrx DPS = 주가 × DIV% 역산값으로 실제 지급 배당금이 아님.
            # 실제 DPS는 yfinance dividends 히스토리 trailing 12M 합산으로 별도 수집.
        })
        df["ticker"] = ticker
        # DPS 컬럼이 있으면 제거 (역산값)
        if "DPS" in df.columns:
            df = df.drop(columns=["DPS"])

        # Filter out rows where all values are 0
        value_cols = ["per", "pbr", "eps", "bps", "dividend_yield"]
        existing = [c for c in value_cols if c in df.columns]
        if existing:
            df = df[df[existing].abs().sum(axis=1) > 0]

        logger.info(f"Collected {len(df)} fundamental records for {ticker}")
        return df

    except Exception as e:
        logger.error(f"Failed to collect fundamentals for {ticker}: {e}")
        return pd.DataFrame()


def collect_market_cap(ticker: str, start_date: str, end_date: str | None = None) -> pd.DataFrame:
    """Collect market cap data for a single stock.

    Args:
        ticker: KRX stock ticker
        start_date: Start date 'YYYYMMDD'
        end_date: End date 'YYYYMMDD'
    """
    try:
        from pykrx import stock as pykrx_stock

        if end_date is None:
            end_date = datetime.now().strftime("%Y%m%d")

        df = pykrx_stock.get_market_cap_by_date(start_date, end_date, ticker)
        if df.empty:
            logger.warning(f"No market cap data for {ticker}")
            return pd.DataFrame()

        df = df.reset_index()
        df = df.rename(columns={
            "날짜": "date",
            "시가총액": "market_cap",
        })
        df["ticker"] = ticker

        logger.info(f"Collected {len(df)} market cap records for {ticker}")
        return df[["date", "ticker", "market_cap"]]

    except Exception as e:
        logger.error(f"Failed to collect market cap for {ticker}: {e}")
        return pd.DataFrame()
