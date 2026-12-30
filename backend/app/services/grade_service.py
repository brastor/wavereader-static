"""Entry grade service - calculates MTF alignment and assigns A/B/C/D grades."""

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.analysis_result import EntryGrade


def calc_mtf_alignment(monthly_regime: float, weekly_trend: float, daily_swing: float) -> dict:
    weights = {"monthly": 0.40, "weekly": 0.35, "daily": 0.25}
    scores = {"monthly": monthly_regime, "weekly": weekly_trend, "daily": daily_swing}

    weighted_sum = sum(w * scores[k] for k, w in weights.items())

    signs = [1 if v > 0.1 else (-1 if v < -0.1 else 0) for v in scores.values()]
    agreement = sum(1 for s in signs if s == signs[0]) / len(signs)

    direction = "bull" if weighted_sum > 0.1 else ("bear" if weighted_sum < -0.1 else "neutral")
    return {
        "alignment_score": round(weighted_sum, 3),
        "agreement_ratio": round(agreement, 3),
        "direction": direction,
    }


def assign_grade(tb_probability: float, alignment_score: float, agreement_ratio: float) -> str:
    if tb_probability >= 0.8 and agreement_ratio >= 0.8:
        return "A"
    elif tb_probability >= 0.65 and agreement_ratio >= 0.6:
        return "B"
    elif tb_probability >= 0.5 and agreement_ratio >= 0.4:
        return "C"
    else:
        return "D"


TEMPLATES = {
    ("A", "bull"): "월봉/주봉/일봉이 모두 상승 방향으로 정렬된 상승 파동 구간입니다. 추세 추종 전략에 적합하나, 이미 충분히 오른 구간일 수 있습니다. (참고용)",
    ("A", "bear"): "전 타임프레임이 하락 방향으로 정렬된 하락 파동 구간입니다. 역발상 관점에서 반등 신호를 모니터링할 수 있습니다. (참고용)",
    ("A", "neutral"): "전 타임프레임이 같은 방향으로 정렬되어 있으나 방향 결정 대기 중입니다. 돌파 방향 확인 후 판단하세요. (참고용)",
    ("B", "bull"): "큰 타임프레임(월봉·주봉)은 상승 중이나 {conflict_tf}에서 단기 조정 중인 회복 구간입니다. 눌림목 진입 전략에 적합합니다. (참고용)",
    ("B", "bear"): "하락 파동 중 단기 반등 시도가 감지됩니다. 역발상 관점에서 중기 추세를 함께 고려하세요. (참고용)",
    ("B", "neutral"): "횡보 구간에서 방향 탐색 중입니다. 돌파/이탈 신호 확인 후 방향에 따라 대응하세요. (참고용)",
    ("C", "bull"): "단기 상승 시도 중이나 상위 타임프레임과 방향이 혼재되어 있습니다. 추세 확정 전까지 관망을 권장합니다. (참고용)",
    ("C", "neutral"): "타임프레임 간 방향이 혼재되어 있습니다. 추세가 결정될 때까지 관망하거나 단기 대응에 활용하세요. (참고용)",
    ("C", "bear"): "하락 흐름 속 불확실한 신호가 감지됩니다. 역발상 전략 시 방향 전환 신호를 추가 확인하세요. (참고용)",
    ("D", "bull"): "단기 반등 신호가 있으나 하락 파동이 지배적인 구간입니다. 역발상 관점에서 저점 탐색 전략을 활용할 수 있습니다. (참고용)",
    ("D", "neutral"): "하락 파동 중 방향 탐색 단계입니다. 충분히 하락한 구간에서 추세 전환 신호를 모니터링하세요. (참고용)",
    ("D", "bear"): "다수 타임프레임에서 하락 파동이 진행 중입니다. 충분한 하락 이후 역발상 관점의 저점 탐색 전략에 활용할 수 있습니다. (참고용)",
}


def generate_comment(grade: str, direction: str, sr_context: str = "", conflict_tf: str = "") -> str:
    template = TEMPLATES.get((grade, direction), TEMPLATES.get((grade, "neutral"), "분석 결과를 확인하세요."))
    return template.format(sr_context=sr_context or "현재가 부근", conflict_tf=conflict_tf or "일부 구간")


async def save_entry_grade(
    db: AsyncSession,
    ticker: str,
    grade: str,
    tb_probability: float,
    mtf_alignment: float,
    explanation: str,
    detail: dict | None = None,
) -> EntryGrade:
    entry = EntryGrade(
        ticker=ticker,
        graded_at=datetime.now(timezone.utc),
        grade=grade,
        tb_probability=tb_probability,
        mtf_alignment=mtf_alignment,
        explanation=explanation,
        detail=detail,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry
