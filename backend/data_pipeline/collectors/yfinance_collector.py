"""US stock OHLCV collector using yfinance."""
import logging
import time

import pandas as pd
import yfinance as yf

logger = logging.getLogger(__name__)

# 추적할 미국 주요 종목 (ticker, 이름, 거래소, 섹터)
US_STOCK_LIST = [
    # Mega Cap Tech
    ("AAPL",  "Apple Inc.",                "NASDAQ", "Technology"),
    ("MSFT",  "Microsoft Corp.",            "NASDAQ", "Technology"),
    ("NVDA",  "NVIDIA Corp.",               "NASDAQ", "Technology"),
    ("GOOGL", "Alphabet Inc.",              "NASDAQ", "Technology"),
    ("AMZN",  "Amazon.com Inc.",            "NASDAQ", "Consumer Discretionary"),
    ("META",  "Meta Platforms Inc.",        "NASDAQ", "Technology"),
    ("TSLA",  "Tesla Inc.",                "NASDAQ", "Consumer Discretionary"),
    ("AVGO",  "Broadcom Inc.",             "NASDAQ", "Technology"),
    ("AMD",   "Advanced Micro Devices",    "NASDAQ", "Technology"),
    ("INTC",  "Intel Corp.",               "NASDAQ", "Technology"),
    ("QCOM",  "Qualcomm Inc.",             "NASDAQ", "Technology"),
    ("CRM",   "Salesforce Inc.",           "NYSE",   "Technology"),
    ("ORCL",  "Oracle Corp.",              "NYSE",   "Technology"),
    ("ADBE",  "Adobe Inc.",               "NASDAQ", "Technology"),
    # Semiconductors
    ("TSM",   "Taiwan Semiconductor",      "NYSE",   "Technology"),
    ("ASML",  "ASML Holding",              "NASDAQ", "Technology"),
    # Finance
    ("JPM",   "JPMorgan Chase",            "NYSE",   "Financials"),
    ("BAC",   "Bank of America",           "NYSE",   "Financials"),
    ("GS",    "Goldman Sachs",             "NYSE",   "Financials"),
    ("MS",    "Morgan Stanley",            "NYSE",   "Financials"),
    ("V",     "Visa Inc.",                 "NYSE",   "Financials"),
    ("MA",    "Mastercard Inc.",           "NYSE",   "Financials"),
    ("BRK-B", "Berkshire Hathaway B",      "NYSE",   "Financials"),
    # Healthcare
    ("UNH",   "UnitedHealth Group",        "NYSE",   "Healthcare"),
    ("LLY",   "Eli Lilly & Co.",           "NYSE",   "Healthcare"),
    ("JNJ",   "Johnson & Johnson",         "NYSE",   "Healthcare"),
    ("PFE",   "Pfizer Inc.",               "NYSE",   "Healthcare"),
    ("ABBV",  "AbbVie Inc.",               "NYSE",   "Healthcare"),
    ("MRK",   "Merck & Co.",               "NYSE",   "Healthcare"),
    # Consumer
    ("KO",    "Coca-Cola Co.",             "NYSE",   "Consumer Staples"),
    ("PEP",   "PepsiCo Inc.",              "NASDAQ", "Consumer Staples"),
    ("WMT",   "Walmart Inc.",              "NYSE",   "Consumer Staples"),
    ("MCD",   "McDonald's Corp.",          "NYSE",   "Consumer Discretionary"),
    ("HD",    "Home Depot Inc.",           "NYSE",   "Consumer Discretionary"),
    ("COST",  "Costco Wholesale",          "NASDAQ", "Consumer Staples"),
    # Energy
    ("XOM",   "Exxon Mobil Corp.",         "NYSE",   "Energy"),
    ("CVX",   "Chevron Corp.",             "NYSE",   "Energy"),
    # Industrial
    ("CAT",   "Caterpillar Inc.",          "NYSE",   "Industrials"),
    ("BA",    "Boeing Co.",               "NYSE",   "Industrials"),
    # ETF
    ("SPY",   "SPDR S&P 500 ETF",         "NYSE",   "ETF"),
    ("QQQ",   "Invesco QQQ Trust",        "NASDAQ", "ETF"),
    ("DIA",   "SPDR Dow Jones ETF",       "NYSE",   "ETF"),
    ("IWM",   "iShares Russell 2000 ETF", "NYSE",   "ETF"),
    ("GLD",   "SPDR Gold Shares",         "NYSE",   "ETF"),
]


# 추적할 일본 주요 종목 (ticker=4자리코드, 이름(일본어), 거래소=TSE, 섹터, 이름(영어))
JAPAN_STOCK_LIST = [
    # 자동차
    ("7203", "トヨタ自動車",                    "TSE", "Automobiles",             "Toyota Motor Corp."),
    ("7267", "本田技研工業",                    "TSE", "Automobiles",             "Honda Motor Co."),
    ("7270", "SUBARU",                         "TSE", "Automobiles",             "Subaru Corp."),
    # テクノロジー
    ("6758", "ソニーグループ",                  "TSE", "Technology",              "Sony Group Corp."),
    ("6861", "キーエンス",                      "TSE", "Technology",              "Keyence Corp."),
    ("8035", "東京エレクトロン",                 "TSE", "Technology",              "Tokyo Electron Ltd."),
    ("6723", "ルネサスエレクトロニクス",          "TSE", "Technology",              "Renesas Electronics Corp."),
    ("6954", "ファナック",                      "TSE", "Technology",              "Fanuc Corp."),
    # 通信・IT
    ("9984", "ソフトバンクグループ",             "TSE", "Communication Services",  "SoftBank Group Corp."),
    ("9433", "KDDI",                           "TSE", "Communication Services",  "KDDI Corp."),
    ("9432", "日本電信電話",                    "TSE", "Communication Services",  "NTT Corp."),
    ("9434", "ソフトバンク",                    "TSE", "Communication Services",  "SoftBank Corp."),
    # 金融
    ("8306", "三菱UFJフィナンシャル・グループ",  "TSE", "Financials",              "Mitsubishi UFJ Financial Group"),
    ("8316", "三井住友フィナンシャルグループ",   "TSE", "Financials",              "Sumitomo Mitsui Financial Group"),
    ("8411", "みずほフィナンシャルグループ",     "TSE", "Financials",              "Mizuho Financial Group"),
    # 商社・総合
    ("8058", "三菱商事",                       "TSE", "Industrials",             "Mitsubishi Corp."),
    ("8001", "伊藤忠商事",                     "TSE", "Industrials",             "Itochu Corp."),
    ("7011", "三菱重工業",                     "TSE", "Industrials",             "Mitsubishi Heavy Industries"),
    ("6501", "日立製作所",                     "TSE", "Industrials",             "Hitachi Ltd."),
    # 製薬
    ("4502", "武田薬品工業",                   "TSE", "Healthcare",              "Takeda Pharmaceutical Co."),
    ("4519", "中外製薬",                       "TSE", "Healthcare",              "Chugai Pharmaceutical Co."),
    # 消費財
    ("7974", "任天堂",                         "TSE", "Consumer Discretionary",  "Nintendo Co."),
    ("2914", "日本たばこ産業",                 "TSE", "Consumer Staples",        "Japan Tobacco Inc."),
    ("4063", "信越化学工業",                   "TSE", "Materials",               "Shin-Etsu Chemical Co."),
    # 採用・サービス
    ("6098", "リクルートホールディングス",       "TSE", "Industrials",             "Recruit Holdings Co."),
    ("7751", "キヤノン",                       "TSE", "Technology",              "Canon Inc."),
    # 電機
    ("6367", "ダイキン工業",                   "TSE", "Industrials",             "Daikin Industries Ltd."),
    ("6594", "日本電産",                       "TSE", "Industrials",             "Nidec Corp."),
    ("6902", "デンソー",                       "TSE", "Automobiles",             "Denso Corp."),
]


def collect_japan_daily_ohlcv(ticker: str, start_date: str, end_date: str) -> pd.DataFrame:
    """yfinance로 일본 주식 일봉 OHLCV 수집 (.T 접미사 사용)."""
    yt = f"{ticker}.T"
    try:
        t = yf.Ticker(yt)
        df = t.history(start=start_date, end=end_date, auto_adjust=True)
        if df.empty:
            return pd.DataFrame()

        df = df.reset_index()
        df["ticker"] = ticker
        df["timeframe"] = "D"
        df = df.rename(columns={
            "Date": "time", "Open": "open", "High": "high",
            "Low": "low", "Close": "close", "Volume": "volume",
        })
        df["time"] = pd.to_datetime(df["time"]).dt.tz_localize(None)
        return df[["time", "ticker", "timeframe", "open", "high", "low", "close", "volume"]]
    except Exception as e:
        logger.error(f"yfinance Japan collect failed [{yt}]: {e}")
        return pd.DataFrame()


def collect_us_daily_ohlcv(ticker: str, start_date: str, end_date: str) -> pd.DataFrame:
    """yfinance로 미국 주식 일봉 OHLCV 수집."""
    try:
        t = yf.Ticker(ticker)
        df = t.history(start=start_date, end=end_date, auto_adjust=True)
        if df.empty:
            return pd.DataFrame()

        df = df.reset_index()
        df["ticker"] = ticker
        df["timeframe"] = "D"
        df = df.rename(columns={
            "Date": "time", "Open": "open", "High": "high",
            "Low": "low", "Close": "close", "Volume": "volume",
        })
        # timezone 제거 (DB 저장용)
        df["time"] = pd.to_datetime(df["time"]).dt.tz_localize(None)
        return df[["time", "ticker", "timeframe", "open", "high", "low", "close", "volume"]]
    except Exception as e:
        logger.error(f"yfinance collect failed [{ticker}]: {e}")
        return pd.DataFrame()


def aggregate_weekly(daily: pd.DataFrame) -> pd.DataFrame:
    """일봉 → 주봉 집계 (금요일 기준)."""
    if daily.empty:
        return pd.DataFrame()
    df = daily.copy()
    df = df.set_index("time").sort_index()
    weekly = df[["open", "high", "low", "close", "volume"]].resample("W-FRI").agg(
        {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
    ).dropna()
    weekly = weekly.reset_index()
    weekly["ticker"] = daily["ticker"].iloc[0]
    weekly["timeframe"] = "W"
    return weekly[["time", "ticker", "timeframe", "open", "high", "low", "close", "volume"]]


def aggregate_monthly(daily: pd.DataFrame) -> pd.DataFrame:
    """일봉 → 월봉 집계."""
    if daily.empty:
        return pd.DataFrame()
    df = daily.copy()
    df = df.set_index("time").sort_index()
    monthly = df[["open", "high", "low", "close", "volume"]].resample("ME").agg(
        {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
    ).dropna()
    monthly = monthly.reset_index()
    monthly["ticker"] = daily["ticker"].iloc[0]
    monthly["timeframe"] = "M"
    return monthly[["time", "ticker", "timeframe", "open", "high", "low", "close", "volume"]]
