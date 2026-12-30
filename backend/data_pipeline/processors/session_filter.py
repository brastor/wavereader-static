"""Session filter - classifies intraday bars into pre-market, market, after-market."""

import pandas as pd


SESSION_TIMES = {
    "pre_market": ("08:30", "09:00"),    # 동시호가
    "market": ("09:00", "15:20"),         # 정규장
    "closing_auction": ("15:20", "15:30"),# 마감 동시호가
    "after_market": ("15:30", "18:00"),   # 시간외
}


def classify_session(timestamp: pd.Timestamp) -> str:
    """Classify a timestamp into a trading session type."""
    t = timestamp.strftime("%H:%M")
    for session, (start, end) in SESSION_TIMES.items():
        if start <= t < end:
            return session
    return "closed"


def add_session_column(df: pd.DataFrame, time_col: str = "time") -> pd.DataFrame:
    """Add session_type column to intraday DataFrame."""
    df = df.copy()
    df["session_type"] = df[time_col].apply(classify_session)
    return df


def filter_regular_session(df: pd.DataFrame) -> pd.DataFrame:
    """Keep only regular market session bars."""
    if "session_type" not in df.columns:
        df = add_session_column(df)
    return df[df["session_type"] == "market"].copy()
