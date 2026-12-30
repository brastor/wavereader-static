"""Liquidity filter - removes low-liquidity stocks from analysis."""

import pandas as pd


def filter_by_liquidity(
    df: pd.DataFrame,
    min_avg_volume: int = 100_000,
    min_avg_value: float = 1_000_000_000,  # 10억원
    window: int = 20,
) -> pd.DataFrame:
    """Filter out bars where liquidity is too low for reliable analysis.

    Args:
        df: OHLCV DataFrame
        min_avg_volume: Minimum 20-day average volume
        min_avg_value: Minimum 20-day average trading value (price * volume)
        window: Rolling window for average calculation
    """
    df = df.copy()
    df["avg_volume"] = df["volume"].rolling(window).mean()
    df["avg_value"] = (df["close"] * df["volume"]).rolling(window).mean()

    mask = (df["avg_volume"] >= min_avg_volume) & (df["avg_value"] >= min_avg_value)
    return df[mask].drop(columns=["avg_volume", "avg_value"])


def is_liquid_stock(ticker_ohlcv: pd.DataFrame, min_avg_volume: int = 100_000) -> bool:
    """Check if a stock meets minimum liquidity requirements."""
    if ticker_ohlcv.empty:
        return False
    avg_vol = ticker_ohlcv["volume"].tail(20).mean()
    return avg_vol >= min_avg_volume
