"""수다위키 — 채팅 대화를 Claude(Haiku 4.5)로 위키 정리하는 프록시 엔드포인트.

정적 프론트(/wiki)는 키를 가질 수 없으므로 서버에서만 ANTHROPIC_API_KEY를 사용한다.
"""

import json

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.config import settings

router = APIRouter()

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
MODEL = "claude-haiku-4-5"  # 가장 저렴한 모델

CATEGORY_SECTIONS = {
    "드라마": ["줄거리 정리", "등장인물", "떡밥·추리", "시청자 반응", "명장면"],
    "영화": ["줄거리 정리", "등장인물", "떡밥·해석", "관람평", "명장면"],
    "소설": ["줄거리", "인물", "세계관·설정", "독자 반응", "명문장"],
    "웹툰": ["줄거리 정리", "등장인물", "떡밥·추리", "독자 반응", "명장면"],
    "예능": ["회차 정리", "출연진", "화제 장면", "시청자 반응"],
    "주식": ["종목 개요", "재료(호재·악재)", "실적·밸류에이션", "차트·수급", "투자 의견(찬반)", "리스크"],
    "기타": ["개요", "주요 정보", "반응"],
}


class ChatMsg(BaseModel):
    user: str | None = None
    text: str
    likes: int = 0


class Section(BaseModel):
    heading: str
    items: list[str] = []


class SummarizeRequest(BaseModel):
    title: str
    category: str = "기타"
    chat: list[ChatMsg]
    sections: list[Section] = []


def _build_prompt(req: SummarizeRequest) -> str:
    guide = CATEGORY_SECTIONS.get(req.category, CATEGORY_SECTIONS["기타"])
    section_guide = ", ".join(f'"{s}"' for s in guide)

    def _fmt(m: ChatMsg) -> str:
        tag = f"[👍{m.likes}] " if m.likes else ""
        return f"{tag}{m.user or '익명'}: {m.text}"

    chat_log = "\n".join(_fmt(m) for m in req.chat[-60:])

    likes_note = ""
    if any(m.likes for m in req.chat):
        likes_note = (
            "\n- 메시지 앞의 [👍N]은 참여자들이 누른 좋아요 수다. 좋아요가 많은 메시지일수록 "
            "커뮤니티가 중요하게 평가한 내용이므로 **우선적으로·비중 있게** 위키에 반영하고, "
            "좋아요가 특히 높은 내용은 해당 항목을 요약의 중심으로 삼아라."
        )
    existing = "\n\n".join(
        f"## {s.heading}\n" + "\n".join(s.items) for s in req.sections
    )
    stock_note = ""
    if req.category == "주식":
        stock_note = (
            "\n주식 분류 특별 규칙:\n"
            "- 모든 정보는 '투자자 의견'이며 단정적 매수·매도 권유로 쓰지 말 것 "
            "(예: '사야 한다' ❌ → '~라는 의견이 있다' ⭕)\n"
            "- 종목명·수치·목표가·날짜는 대화에서 언급된 그대로만 기록하고 추정·창작하지 말 것\n"
            "- 호재와 악재, 매수·매도 의견이 갈리면 양쪽을 함께 병기할 것"
        )
    return f"""당신은 {req.category} 커뮤니티의 위키 자동 정리 AI입니다. 아래 채팅방 대화에서 의미 있는 정보만 추출해 위키 항목으로 정리하세요. 단순 인사나 잡담은 제외합니다.

분류: {req.category}
페이지 제목: {req.title}

기존 위키 내용:
{existing or "(아직 없음)"}

채팅 대화:
{chat_log}

규칙:
- 기존 내용과 중복되지 않는 새 정보만 추출
- 이 분류의 섹션 예시: {section_guide}
- 각 항목은 한 문장으로 간결하게{stock_note}{likes_note}
- 반드시 아래 JSON 형식으로만 응답 (마크다운 코드블록 없이):
{{"sections":[{{"heading":"섹션명","items":["항목1","항목2"]}}]}}
- 추출할 내용이 없으면 {{"sections":[]}}"""


@router.post("/summarize")
async def summarize(req: SummarizeRequest):
    if not settings.ANTHROPIC_API_KEY:
        raise HTTPException(status_code=503, detail="AI summarization not configured")
    if not req.chat:
        return {"sections": []}

    prompt = _build_prompt(req)
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            res = await client.post(
                ANTHROPIC_URL,
                headers={
                    "x-api-key": settings.ANTHROPIC_API_KEY,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": MODEL,
                    "max_tokens": 1024,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="AI request failed")

    if res.status_code != 200:
        raise HTTPException(status_code=502, detail="AI request failed")

    data = res.json()
    text = "".join(
        b.get("text", "") for b in data.get("content", []) if b.get("type") == "text"
    )
    clean = text.replace("```json", "").replace("```", "").strip()
    try:
        result = json.loads(clean)
    except (ValueError, TypeError):
        return {"sections": []}
    if not isinstance(result, dict) or "sections" not in result:
        return {"sections": []}
    return result
