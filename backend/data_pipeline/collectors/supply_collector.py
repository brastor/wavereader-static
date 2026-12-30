"""Supply/Demand data collector - foreign/institutional investor trading data.

Uses pykrx for Korean stock market investor flow data.
"""

import logging
import time
from datetime import datetime, timedelta

import pandas as pd
import numpy as np
from sqlalchemy import create_engine, text

logger = logging.getLogger(__name__)


def collect_investor_trading(ticker: str, start_date: str, end_date: str) -> pd.DataFrame:
    """Collect investor trading data via pykrx.

    Returns DataFrame with columns: date, ticker, foreign_net, inst_net, retail_net
    """
    try:
        from pykrx import stock as pykrx_stock

        # 투자자별 순매수
        df = pykrx_stock.get_market_trading_value_by_date(
            start_date.replace("-", ""),
            end_date.replace("-", ""),
            ticker,
        )
        if df.empty:
            return pd.DataFrame()

        df = df.reset_index()
        df.columns = [c.strip() for c in df.columns]

        result = pd.DataFrame()
        result["date"] = pd.to_datetime(df.iloc[:, 0])
        result["ticker"] = ticker

        # Column names vary by pykrx version; map by position
        col_map = df.columns.tolist()
        if len(col_map) >= 4:
            result["foreign_net"] = df.iloc[:, 3].astype(float).astype(int)  # 외국인
        if len(col_map) >= 3:
            result["inst_net"] = df.iloc[:, 2].astype(float).astype(int)  # 기관
        if len(col_map) >= 2:
            result["retail_net"] = df.iloc[:, 1].astype(float).astype(int)  # 개인

        return result

    except Exception as e:
        logger.error(f"Failed to collect investor data for {ticker}: {e}")
        return pd.DataFrame()


def collect_short_selling(ticker: str, start_date: str, end_date: str) -> pd.DataFrame:
    """Collect short selling data via pykrx."""
    try:
        from pykrx import stock as pykrx_stock

        df = pykrx_stock.get_shorting_volume_by_date(
            start_date.replace("-", ""),
            end_date.replace("-", ""),
            ticker,
        )
        if df.empty:
            return pd.DataFrame()

        df = df.reset_index()
        result = pd.DataFrame()
        result["date"] = pd.to_datetime(df.iloc[:, 0])
        result["ticker"] = ticker

        # 공매도 거래량, 잔고
        if len(df.columns) >= 3:
            result["short_volume"] = df.iloc[:, 1].astype(float).astype(int)
        if len(df.columns) >= 5:
            result["short_balance"] = df.iloc[:, 3].astype(float).astype(int)

        return result

    except Exception as e:
        logger.error(f"Failed to collect short data for {ticker}: {e}")
        return pd.DataFrame()


def save_supply_demand(engine, df: pd.DataFrame) -> int:
    """Save supply/demand data to database."""
    if df.empty:
        return 0

    with engine.connect() as conn:
        for _, row in df.iterrows():
            conn.execute(
                text("""
                    INSERT INTO supply_demand (date, ticker, foreign_net, inst_net, retail_net, short_volume, short_balance)
                    VALUES (:date, :ticker, :foreign_net, :inst_net, :retail_net, :short_volume, :short_balance)
                    ON CONFLICT (date, ticker) DO UPDATE SET
                        foreign_net = COALESCE(EXCLUDED.foreign_net, supply_demand.foreign_net),
                        inst_net = COALESCE(EXCLUDED.inst_net, supply_demand.inst_net),
                        retail_net = COALESCE(EXCLUDED.retail_net, supply_demand.retail_net),
                        short_volume = COALESCE(EXCLUDED.short_volume, supply_demand.short_volume),
                        short_balance = COALESCE(EXCLUDED.short_balance, supply_demand.short_balance)
                """),
                {
                    "date": row["date"],
                    "ticker": row["ticker"],
                    "foreign_net": int(row.get("foreign_net", 0)) if pd.notna(row.get("foreign_net")) else None,
                    "inst_net": int(row.get("inst_net", 0)) if pd.notna(row.get("inst_net")) else None,
                    "retail_net": int(row.get("retail_net", 0)) if pd.notna(row.get("retail_net")) else None,
                    "short_volume": int(row.get("short_volume", 0)) if pd.notna(row.get("short_volume")) else None,
                    "short_balance": int(row.get("short_balance", 0)) if pd.notna(row.get("short_balance")) else None,
                },
            )
        conn.commit()
    return len(df)


def backfill_supply_demand(engine, ticker: str, years: int = 1, delay: float = 0.3):
    """Backfill supply/demand data for a single stock."""
    end_date = datetime.now().strftime("%Y-%m-%d")
    start_date = (datetime.now() - timedelta(days=years * 365)).strftime("%Y-%m-%d")

    # Investor trading data
    investor_df = collect_investor_trading(ticker, start_date, end_date)
    time.sleep(delay)

    # Short selling data
    short_df = collect_short_selling(ticker, start_date, end_date)
    time.sleep(delay)

    # Merge
    if investor_df.empty and short_df.empty:
        return 0

    if not investor_df.empty and not short_df.empty:
        merged = investor_df.merge(
            short_df[["date", "ticker", "short_volume", "short_balance"]],
            on=["date", "ticker"],
            how="outer",
        )
    elif not investor_df.empty:
        merged = investor_df
        merged["short_volume"] = None
        merged["short_balance"] = None
    else:
        merged = short_df
        merged["foreign_net"] = None
        merged["inst_net"] = None
        merged["retail_net"] = None

    return save_supply_demand(engine, merged)
