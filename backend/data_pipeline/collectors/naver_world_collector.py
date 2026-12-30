"""네이버 금융 해외주식(미국/일본) 일별 시세(OHLCV) 수집.

한국 서버 IP에서 yfinance 는 Yahoo rate-limit(YFRateLimitError)에 걸려 전량
실패하므로, 한국 IP 친화적이고 rate-limit 이 사실상 없는 네이버 금융 해외 API 로
시세를 수집한다.

엔드포인트:
- 차트:  https://api.stock.naver.com/chart/foreign/item/{reutersCode}/day
            ?startDateTime=YYYYMMDD&endDateTime=YYYYMMDD
- 검색:  https://m.stock.naver.com/front-api/search/autoComplete
            ?query={ticker}&target=stock

reutersCode(심볼) 규칙:
- NYSE:   접미사 없음        (IBM)
- NASDAQ: .O                 (AAPL.O)
- AMEX:   .K 또는 없음(혼재) (IBMO.K, SPY)
- TSE:    .T                 (7203.T)
"""

import logging
from typing import Optional

import requests

logger = logging.getLogger(__name__)

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
}

_CHART_URL = "https://api.stock.naver.com/chart/foreign/item/{code}/day"
_SEARCH_URL = "https://m.stock.naver.com/front-api/search/autoComplete"


def reuters_candidates(ticker: str, market: str) -> list[str]:
    """market 기준 reutersCode 후보 (적중 가능성 높은 순)."""
    m = (market or "").upper()
    if m == "NASDAQ":
        return [f"{ticker}.O"]
    if m == "NYSE":
        return [ticker]
    if m == "AMEX":
        return [f"{ticker}.K", ticker]
    if m == "TSE":
        return [f"{ticker}.T"]
    return [ticker, f"{ticker}.O"]


def _get_json(url: str, params: Optional[dict] = None, timeout: int = 15):
    resp = requests.get(url, headers=_HEADERS, params=params, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def fetch_daily(reuters_code: str, start: str, end: str) -> list[dict]:
    """차트 API 에서 일별 OHLCV 조회.

    Args:
        reuters_code: 네이버 심볼 (예: 'AAPL.O', 'IBM', '7203.T')
        start, end:   'YYYYMMDD'

    Returns:
        [{"date": "YYYYMMDD", "open", "high", "low", "close", "volume"}] — 없으면 []
    """
    url = _CHART_URL.format(code=reuters_code)
    try:
        data = _get_json(url, params={"startDateTime": start, "endDateTime": end})
    except (requests.RequestException, ValueError) as e:
        logger.debug(f"네이버 차트 요청 실패 [{reuters_code}]: {e}")
        return []

    if not isinstance(data, list) or not data:
        return []

    rows: list[dict] = []
    for d in data:
        try:
            rows.append({
                "date":   str(d["localDate"]),
                "open":   float(d["openPrice"]),
                "high":   float(d["highPrice"]),
                "low":    float(d["lowPrice"]),
                "close":  float(d["closePrice"]),
                "volume": int(d.get("accumulatedTradingVolume") or 0),
            })
        except (KeyError, TypeError, ValueError):
            continue
    return rows


def search_reuters_code(ticker: str, nation: str = "USA") -> Optional[str]:
    """검색 API 로 정확한 reutersCode 해석 (candidate 전부 실패 시 fallback)."""
    try:
        data = _get_json(_SEARCH_URL, params={"query": ticker, "target": "stock"})
    except (requests.RequestException, ValueError):
        return None

    items = ((data or {}).get("result") or {}).get("items") or []
    # 1순위: 심볼·국가 모두 정확히 일치
    for it in items:
        if it.get("code", "").upper() == ticker.upper() and it.get("nationCode") == nation:
            return it.get("reutersCode")
    # 2순위: 심볼만 정확히 일치
    for it in items:
        if it.get("code", "").upper() == ticker.upper():
            return it.get("reutersCode")
    return None


def resolve_and_fetch(
    ticker: str, market: str, start: str, end: str, nation: str = "USA"
) -> tuple[Optional[str], list[dict]]:
    """reutersCode 후보를 순차 시도해 시세를 가져온다.

    후보가 전부 빈 결과면 검색 API 로 코드를 해석해 한 번 더 시도한다.

    Returns:
        (reuters_code, daily_rows) — 모두 실패 시 (None, [])
    """
    for code in reuters_candidates(ticker, market):
        rows = fetch_daily(code, start, end)
        if rows:
            return code, rows

    code = search_reuters_code(ticker, nation)
    if code:
        rows = fetch_daily(code, start, end)
        if rows:
            return code, rows

    return None, []
