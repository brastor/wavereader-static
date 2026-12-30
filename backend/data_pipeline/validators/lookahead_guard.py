"""Look-Ahead Bias Guard - prevents future data leakage in feature engineering.

All rolling calculations MUST use shift(1) to avoid peeking at the current bar.
This module provides utilities to verify compliance.
"""

import logging

import pandas as pd
import numpy as np

logger = logging.getLogger(__name__)


def safe_rolling(series: pd.Series, window: int, func: str = "mean") -> pd.Series:
    """Apply rolling calculation with automatic shift(1) to prevent look-ahead bias."""
    rolled = getattr(series.rolling(window=window), func)()
    return rolled.shift(1)


def verify_no_lookahead(features_df: pd.DataFrame, target_col: str) -> bool:
    """Verify that no feature column has perfect correlation with the target.

    Perfect correlation suggests look-ahead bias.
    """
    if target_col not in features_df.columns:
        logger.warning(f"Target column '{target_col}' not found")
        return True

    target = features_df[target_col]
    suspicious = []

    for col in features_df.columns:
        if col == target_col:
            continue
        corr = features_df[col].corr(target)
        if abs(corr) > 0.99:
            suspicious.append((col, corr))

    if suspicious:
        for col, corr in suspicious:
            logger.error(f"LOOK-AHEAD BIAS SUSPECTED: {col} has {corr:.4f} correlation with {target_col}")
        return False

    return True
