"""Macro data collector - KOSPI index, USD/KRW exchange rate, VIX.

Uses yfinance for convenience.
"""

import logging

import pandas as pd

logger = logging.getLogger(__name__)

MACRO_SYMBOLS = {
    "kospi": "^KS11",
    "kosdaq": "^KQ11",
    "usdkrw": "USDKRW=X",
    "vix": "^VIX",
    "us10y": "^TNX",
}


def collect_macro_data(symbol_key: str, start_date: str, end_date: str | None = None) -> pd.DataFrame:
    """Collect macro indicator data via yfinance.

    Args:
        symbol_key: One of 'kospi', 'kosdaq', 'usdkrw', 'vix', 'us10y'
        start_date: 'YYYY-MM-DD'
        end_date: 'YYYY-MM-DD' (defaults to today)
    """
    try:
        import yfinance as yf

        symbol = MACRO_SYMBOLS.get(symbol_key)
        if not symbol:
            raise ValueError(f"Unknown macro symbol key: {symbol_key}")

        ticker = yf.Ticker(symbol)
        df = ticker.history(start=start_date, end=end_date)

        if df.empty:
            logger.warning(f"No macro data for {symbol_key}")
            return pd.DataFrame()

        df = df.reset_index()
        df.columns = [c.lower() for c in df.columns]
        df["symbol"] = symbol_key

        logger.info(f"Collected {len(df)} macro data points for {symbol_key}")
        return df

    except Exception as e:
        logger.error(f"Failed to collect macro data for {symbol_key}: {e}")
        return pd.DataFrame()
