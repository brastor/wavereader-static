"""KRX data collector using FinanceDataReader and pykrx.

Collects OHLCV data for Korean stocks from public sources.
"""

import logging
from datetime import datetime, timedelta

import pandas as pd

logger = logging.getLogger(__name__)


def collect_daily_ohlcv(ticker: str, start_date: str, end_date: str | None = None) -> pd.DataFrame:
    """Collect daily OHLCV data for a single stock using FinanceDataReader.

    Args:
        ticker: KRX stock ticker (e.g., '005930')
        start_date: Start date string 'YYYY-MM-DD'
        end_date: End date string (defaults to today)

    Returns:
        DataFrame with columns: Date, Open, High, Low, Close, Volume
    """
    try:
        import FinanceDataReader as fdr

        df = fdr.DataReader(ticker, start_date, end_date)
        if df.empty:
            logger.warning(f"No data returned for {ticker}")
            return pd.DataFrame()

        df = df.reset_index()
        df = df.rename(columns={"Date": "time"})
        df["ticker"] = ticker
        df["timeframe"] = "D"

        # Ensure consistent column names (lowercase)
        df.columns = [c.lower() for c in df.columns]

        logger.info(f"Collected {len(df)} daily bars for {ticker}")
        return df[["time", "ticker", "timeframe", "open", "high", "low", "close", "volume"]]

    except Exception as e:
        logger.error(f"Failed to collect data for {ticker}: {e}")
        return pd.DataFrame()


def collect_supply_demand(ticker: str, start_date: str, end_date: str | None = None) -> pd.DataFrame:
    """Collect investor trading data (foreign/institutional) using pykrx.

    Args:
        ticker: KRX stock ticker
        start_date: Start date 'YYYYMMDD'
        end_date: End date 'YYYYMMDD'
    """
    try:
        from pykrx import stock as pykrx_stock

        if end_date is None:
            end_date = datetime.now().strftime("%Y%m%d")

        df = pykrx_stock.get_market_trading_value_by_date(start_date, end_date, ticker)
        if df.empty:
            logger.warning(f"No supply/demand data for {ticker}")
            return pd.DataFrame()

        df = df.reset_index()
        df["ticker"] = ticker

        logger.info(f"Collected {len(df)} supply/demand records for {ticker}")
        return df

    except Exception as e:
        logger.error(f"Failed to collect supply/demand for {ticker}: {e}")
        return pd.DataFrame()
