"""네이버 금융 모바일 API를 통한 연간 재무 데이터 수집.

엔드포인트: https://m.stock.naver.com/api/stock/{ticker}/finance/annual

수집 데이터:
- isConsensus=N → 실적(A): 확정 연간 재무제표
- isConsensus=Y → 추정(E): 증권사 애널리스트 컨센서스
- 단위: 억원 (매출/영업이익/순이익), 원 (EPS/BPS/DPS), 배 (PER/PBR), % (ROE 등)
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

NAVER_ANNUAL_URL = "https://m.stock.naver.com/api/stock/{ticker}/finance/annual"

# rowList title → 내부 필드명 매핑
_ROW_MAP = {
    "매출액":      "revenue",
    "영업이익":    "operating_profit",
    "당기순이익":  "net_income",
    "ROE":         "roe",
    "부채비율":    "debt_ratio",
    "영업이익률":  "operating_margin",
    "EPS":         "eps",
    "PER":         "per",
    "BPS":         "bps",
    "PBR":         "pbr",
    "주당배당금":  "dps",
}


def _to_float(val: str) -> Optional[float]:
    """문자열 → float. '-', 빈 값은 None."""
    if not val:
        return None
    val = val.strip().replace(",", "")
    if val in ("-", "N/A", "n/a", "—", ""):
        return None
    try:
        return float(val)
    except ValueError:
        return None


def _parse_period(key: str, is_consensus: bool) -> tuple[Optional[int], int, str]:
    """기간 키 파싱.

    Args:
        key:          '202412', '202612' 형태
        is_consensus: True → 'E', False → 'A'

    Returns:
        (fiscal_year, fiscal_month, period_type)
    """
    try:
        fiscal_year  = int(key[:4])
        fiscal_month = int(key[4:6])
        period_type  = "E" if is_consensus else "A"
        return fiscal_year, fiscal_month, period_type
    except (ValueError, IndexError):
        return None, 12, "A"


def scrape_annual_fundamentals(ticker: str) -> list[dict]:
    """네이버 금융 API에서 연간 실적(A) + 추정(E) 수집.

    Args:
        ticker: KRX 티커 (예: '005930')

    Returns:
        [{"ticker", "fiscal_year", "fiscal_month", "period_type",
          "revenue", "operating_profit", "net_income",
          "roe", "debt_ratio", "operating_margin",
          "eps", "per", "bps", "pbr", "dps",
          "source": "naver"}]
    """
    url = NAVER_ANNUAL_URL.format(ticker=ticker)
    try:
        resp = requests.get(url, headers=_HEADERS, timeout=15)
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException as e:
        logger.error(f"네이버 금융 API 요청 실패 {ticker}: {e}")
        return []
    except ValueError as e:
        logger.error(f"네이버 금융 API JSON 파싱 실패 {ticker}: {e}")
        return []

    finance_info = data.get("financeInfo", {})
    tr_title_list = finance_info.get("trTitleList", [])
    row_list      = finance_info.get("rowList", [])

    if not tr_title_list:
        logger.warning(f"네이버 금융 데이터 없음: {ticker}")
        return []

    # 기간별 메타데이터 구성 {key: (fiscal_year, fiscal_month, period_type)}
    period_meta: dict[str, tuple[int, int, str]] = {}
    for col in tr_title_list:
        key          = col["key"]              # '202412'
        is_consensus = col.get("isConsensus", "N") == "Y"
        fy, fm, pt   = _parse_period(key, is_consensus)
        if fy:
            period_meta[key] = (fy, fm, pt)

    # 기간별 dict 초기화
    period_data: dict[str, dict] = {
        key: {
            "ticker":       ticker,
            "fiscal_year":  fy,
            "fiscal_month": fm,
            "period_type":  pt,
            "source":       "naver",
        }
        for key, (fy, fm, pt) in period_meta.items()
    }

    # 행별 값 채우기
    for row in row_list:
        title      = row.get("title", "").strip()
        field_name = _ROW_MAP.get(title)
        if not field_name:
            continue

        columns = row.get("columns", {})
        for key, cell in columns.items():
            if key not in period_data:
                continue
            val = _to_float(cell.get("value", ""))
            period_data[key][field_name] = val

    results = list(period_data.values())
    logger.info(f"네이버 금융 수집 완료: {ticker} — {len(results)}개 기간 "
                f"({sum(1 for r in results if r['period_type']=='A')}A / "
                f"{sum(1 for r in results if r['period_type']=='E')}E)")
    return results
