"""User preferences API — trading style, default dashboard filters, notification settings."""

from pydantic import BaseModel
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_user
from app.core.database import get_db
from app.models.preference import UserPreference
from app.models.user import User

router = APIRouter()


class PreferenceResponse(BaseModel):
    trading_style: str
    default_market: str
    default_grade_filter: str
    default_dir_filter: str
    default_min_agreement: float
    notify_in_app: bool
    notify_push: bool


class PreferenceUpdate(BaseModel):
    trading_style: str | None = None
    default_market: str | None = None
    default_grade_filter: str | None = None
    default_dir_filter: str | None = None
    default_min_agreement: float | None = None
    notify_in_app: bool | None = None
    notify_push: bool | None = None


def _pref_to_response(pref: UserPreference | None) -> PreferenceResponse:
    if not pref:
        return PreferenceResponse(
            trading_style="balanced", default_market="all",
            default_grade_filter="", default_dir_filter="",
            default_min_agreement=0.0, notify_in_app=True, notify_push=False,
        )
    return PreferenceResponse(
        trading_style=pref.trading_style,
        default_market=pref.default_market,
        default_grade_filter=pref.default_grade_filter,
        default_dir_filter=pref.default_dir_filter,
        default_min_agreement=pref.default_min_agreement,
        notify_in_app=pref.notify_in_app,
        notify_push=pref.notify_push,
    )


@router.get("", response_model=PreferenceResponse)
async def get_preferences(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(UserPreference).where(UserPreference.user_id == user.id))
    return _pref_to_response(result.scalar_one_or_none())


@router.patch("", response_model=PreferenceResponse)
async def update_preferences(
    req: PreferenceUpdate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(UserPreference).where(UserPreference.user_id == user.id))
    pref = result.scalar_one_or_none()
    if not pref:
        pref = UserPreference(user_id=user.id)
        db.add(pref)

    for field, val in req.model_dump(exclude_none=True).items():
        setattr(pref, field, val)

    await db.commit()
    await db.refresh(pref)
    return _pref_to_response(pref)
