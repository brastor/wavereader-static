"""DART(금융감독원 전자공시시스템) API를 통한 연간 실적(A) 재무제표 수집.

수집 데이터: 사업보고서 기준 매출액, 영업이익, 당기순이익, 자산/자본/부채 총계
파생 계산: ROE, ROA, 영업이익률, 부채비율

DART OpenAPI 신청: https://opendart.fss.or.kr
"""

import io
import logging
import zipfile
import xml.etree.ElementTree as ET
from typing import Optional

import requests

logger = logging.getLogger(__name__)

DART_BASE_URL = "https://opendart.fss.or.kr/api"

# 보고서 코드
REPORT_ANNUAL = "11011"   # 사업보고서 (연간)
REPORT_Q1     = "11013"   # 1분기보고서
REPORT_HALF   = "11012"   # 반기보고서
REPORT_Q3     = "11014"   # 3분기보고서

# corp_code 캐시 (stock_code → dart corp_code)
_corp_code_cache: dict[str, str] = {}


def _get_api_key() -> str:
    from app.config import settings
    return settings.DART_API_KEY


def load_corp_codes(force_reload: bool = False) -> dict[str, str]:
    """DART 전체 법인 코드 다운로드 및 파싱.

    Returns:
        {stock_code(KRX 6자리): corp_code(DART 8자리)}
    """
    global _corp_code_cache

    if _corp_code_cache and not force_reload:
        return _corp_code_cache

    url = f"{DART_BASE_URL}/corpCode.xml"
    resp = requests.get(url, params={"crtfc_key": _get_api_key()}, timeout=60)
    resp.raise_for_status()

    with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
        with zf.open("CORPCODE.xml") as f:
            tree = ET.parse(f)

    root = tree.getroot()
    mapping: dict[str, str] = {}
    for item in root.findall("list"):
        stock_code = (item.findtext("stock_code") or "").strip()
        corp_code  = (item.findtext("corp_code")  or "").strip()
        if stock_code:
            mapping[stock_code] = corp_code

    _corp_code_cache = mapping
    logger.info(f"DART corp_code 로드 완료: {len(mapping)}개")
    return mapping


def get_corp_code(ticker: str) -> Optional[str]:
    """KRX 티커 → DART corp_code 변환."""
    return load_corp_codes().get(ticker)


def _parse_amount(val: str) -> Optional[float]:
    """DART 금액 문자열 파싱 (쉼표·공백 제거, 음수 처리)."""
    if not val:
        return None
    try:
        return float(val.replace(",", "").replace(" ", ""))
    except (ValueError, TypeError):
        return None


def fetch_financial_statements(
    corp_code: str,
    bsns_year: int,
    reprt_code: str = REPORT_ANNUAL,
    fs_div: str = "CFS",
) -> list[dict]:
    """DART API fnlttSinglAcnt — 재무제표 계정 목록 조회.

    Args:
        corp_code:  DART 법인코드 (8자리)
        bsns_year:  회계연도 (예: 2024)
        reprt_code: 보고서 종류 (기본: 사업보고서)
        fs_div:     CFS=연결, OFS=별도

    Returns:
        계정 항목 리스트 (sj_div, account_nm, thstrm_amount, ...)
    """
    url = f"{DART_BASE_URL}/fnlttSinglAcnt.json"
    params = {
        "crtfc_key": _get_api_key(),
        "corp_code": corp_code,
        "bsns_year": str(bsns_year),
        "reprt_code": reprt_code,
        "fs_div": fs_div,
    }

    resp = requests.get(url, params=params, timeout=30)
    resp.raise_for_status()
    data = resp.json()

    status = data.get("status", "")
    if status == "013":  # 데이터 없음
        logger.info(f"DART 데이터 없음: corp_code={corp_code}, year={bsns_year}")
        return []
    if status != "000":
        logger.warning(f"DART API 오류 {status}: {data.get('message')} (corp_code={corp_code})")
        return []

    return data.get("list", [])


# 재무제표 계정명 → 내부 키 매핑
# IS = 손익계산서, BS = 재무상태표
_ACCOUNT_MAP: dict[str, str] = {
    # 매출액
    "매출액":              "revenue",
    "수익(매출액)":        "revenue",
    "영업수익":            "revenue",
    # 영업이익
    "영업이익":            "operating_profit",
    "영업이익(손실)":      "operating_profit",
    # 당기순이익
    "당기순이익":          "net_income",
    "당기순이익(손실)":    "net_income",
    "연결당기순이익":      "net_income",
    "지배기업 소유주지분 당기순이익": "net_income",
    # 자산총계
    "자산총계":            "total_assets",
    # 자본총계
    "자본총계":            "total_equity",
    "지배기업 소유주지분": "total_equity",
    # 부채총계
    "부채총계":            "total_liabilities",
}


def parse_financial_metrics(items: list[dict]) -> dict:
    """재무제표 계정 목록에서 핵심 지표 추출 및 파생 지표 계산."""
    metrics: dict[str, Optional[float]] = {
        "revenue":          None,
        "operating_profit": None,
        "net_income":       None,
        "total_assets":     None,
        "total_equity":     None,
        "total_liabilities":None,
        "debt_ratio":       None,
        "operating_margin": None,
        "roe":              None,
        "roa":              None,
    }

    for item in items:
        nm = (item.get("account_nm") or "").strip()
        key = _ACCOUNT_MAP.get(nm)
        if key and metrics[key] is None:
            val = _parse_amount(item.get("thstrm_amount", ""))
            metrics[key] = val

    # 파생 지표 계산
    rev  = metrics["revenue"]
    op   = metrics["operating_profit"]
    ni   = metrics["net_income"]
    ta   = metrics["total_assets"]
    te   = metrics["total_equity"]
    tl   = metrics["total_liabilities"]

    if te and tl and te != 0:
        metrics["debt_ratio"] = round(tl / te * 100, 2)

    if rev and op and rev != 0:
        metrics["operating_margin"] = round(op / rev * 100, 2)

    if ni and te and te != 0:
        metrics["roe"] = round(ni / te * 100, 2)

    if ni and ta and ta != 0:
        metrics["roa"] = round(ni / ta * 100, 2)

    return metrics


def collect_dart_annual(ticker: str, years: list[int]) -> list[dict]:
    """DART API로 연간 실적(A) 수집.

    Args:
        ticker: KRX 티커 (예: '005930')
        years:  수집할 회계연도 목록 (예: [2022, 2023, 2024])

    Returns:
        [{"ticker", "fiscal_year", "fiscal_month", "period_type": "A",
          "revenue", "operating_profit", "net_income", "total_assets",
          "total_equity", "total_liabilities", "debt_ratio",
          "operating_margin", "roe", "roa", "source": "dart"}]
    """
    corp_code = get_corp_code(ticker)
    if not corp_code:
        logger.warning(f"DART corp_code 없음: {ticker}")
        return []

    results = []
    for year in years:
        try:
            items = fetch_financial_statements(corp_code, year)
            if not items:
                continue

            # 별도재무제표로 재시도 (연결 없는 경우)
            if all(item.get("fs_div") != "CFS" for item in items):
                items = fetch_financial_statements(corp_code, year, fs_div="OFS")

            metrics = parse_financial_metrics(items)

            results.append({
                "ticker":       ticker,
                "fiscal_year":  year,
                "fiscal_month": 12,
                "period_type":  "A",
                "source":       "dart",
                **metrics,
            })
            logger.info(f"DART 수집 완료: {ticker} {year}년")

        except requests.HTTPError as e:
            logger.error(f"DART HTTP 오류 {ticker} {year}: {e}")
        except Exception as e:
            logger.error(f"DART 수집 실패 {ticker} {year}: {e}")

    return results
