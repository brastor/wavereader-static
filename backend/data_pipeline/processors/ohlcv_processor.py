"""OHLCV data processor - gap handling, session filtering, data cleaning."""

import pandas as pd
import numpy as np


def handle_gaps(df: pd.DataFrame) -> pd.DataFrame:
    """Process price gaps between sessions.

    Adds gap_size, gap_direction, gap_fill_ratio columns.
    """
    df = df.copy()
    df["prev_close"] = df["close"].shift(1)
    df["gap_size"] = (df["open"] - df["prev_close"]) / df["prev_close"].replace(0, np.nan)
    df["gap_direction"] = np.sign(df["gap_size"])

    # Gap fill ratio: how much of the gap was filled during the session
    gap = df["open"] - df["prev_close"]
    fill = np.where(
        gap > 0,
        (df["open"] - df["low"]) / gap.replace(0, np.nan),   # Up gap: filled by going down
        (df["open"] - df["high"]) / gap.replace(0, np.nan),  # Down gap: filled by going up
    )
    df["gap_fill_ratio"] = np.clip(fill, 0, 1)

    return df


def forward_fill_missing(df: pd.DataFrame, max_consecutive: int = 3) -> pd.DataFrame:
    """Forward-fill missing values, but flag gaps longer than max_consecutive."""
    df = df.copy()
    consecutive_na = df["close"].isna().astype(int).groupby(df["close"].notna().cumsum()).cumsum()
    mask = consecutive_na <= max_consecutive
    df.loc[mask] = df.loc[mask].ffill()
    return df


def filter_trading_halted(df: pd.DataFrame) -> pd.DataFrame:
    """Remove rows where stock was trading-halted (volume = 0 for extended period)."""
    return df[df["volume"] > 0].copy()
