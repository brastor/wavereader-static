"""Data quality validator for OHLCV and supply/demand data."""

import logging

import pandas as pd
import numpy as np

logger = logging.getLogger(__name__)


class DataQualityReport:
    def __init__(self, ticker: str):
        self.ticker = ticker
        self.issues: list[str] = []
        self.stats: dict = {}

    @property
    def is_valid(self) -> bool:
        return len([i for i in self.issues if "CRITICAL" in i]) == 0


def validate_ohlcv(df: pd.DataFrame, ticker: str) -> DataQualityReport:
    """Validate OHLCV data quality."""
    report = DataQualityReport(ticker)

    if df.empty:
        report.issues.append("CRITICAL: Empty dataframe")
        return report

    # Missing values
    missing_ratio = df.isnull().sum() / len(df)
    for col, ratio in missing_ratio.items():
        if ratio > 0.01:
            report.issues.append(f"WARNING: {col} has {ratio:.1%} missing values")
        if ratio > 0.05:
            report.issues.append(f"CRITICAL: {col} has {ratio:.1%} missing values (>5%)")

    # Price spikes (>30% daily change)
    if "close" in df.columns and len(df) > 1:
        returns = df["close"].pct_change().abs()
        spikes = returns[returns > 0.30]
        if len(spikes) > 0:
            report.issues.append(f"WARNING: {len(spikes)} price spikes >30% detected")
            report.stats["spike_dates"] = spikes.index.tolist()

    # Zero volume
    if "volume" in df.columns:
        zero_vol = (df["volume"] == 0).sum()
        if zero_vol > 0:
            report.issues.append(f"INFO: {zero_vol} bars with zero volume")

    # OHLC consistency
    if all(c in df.columns for c in ["open", "high", "low", "close"]):
        invalid = (df["high"] < df["low"]).sum()
        if invalid > 0:
            report.issues.append(f"CRITICAL: {invalid} bars where high < low")

    report.stats["total_bars"] = len(df)
    report.stats["date_range"] = f"{df.index.min()} to {df.index.max()}" if hasattr(df.index, "min") else "N/A"

    return report
