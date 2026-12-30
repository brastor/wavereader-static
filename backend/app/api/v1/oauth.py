"""Google OAuth 2.0 login endpoints."""

import hashlib
import hmac
import secrets
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, Query
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.auth_cookie import set_auth_cookie
from app.core.database import get_db
from app.core.security import create_access_token
from app.models.oauth import OAuthAccount
from app.models.preference import UserPreference
from app.models.user import User

router = APIRouter()

# ── State helpers (HMAC-signed, stateless) ─────────────

def _make_state(provider: str) -> str:
    nonce = secrets.token_hex(16)
    mac = hmac.new(settings.SECRET_KEY.encode(), f"{provider}:{nonce}".encode(), hashlib.sha256).hexdigest()
    return f"{provider}:{nonce}:{mac}"


def _verify_state(state: str) -> str | None:
    """Returns provider name if valid, None if tampered."""
    try:
        provider, nonce, mac = state.split(":")
    except ValueError:
        return None
    expected = hmac.new(settings.SECRET_KEY.encode(), f"{provider}:{nonce}".encode(), hashlib.sha256).hexdigest()
    return provider if hmac.compare_digest(mac, expected) else None


# ── Find-or-create user ─────────────────────────────────

async def _find_or_create_user(
    db: AsyncSession,
    provider: str,
    provider_id: str,
    email: str,
    name: str | None,
) -> User:
    # 1. Existing OAuth account
    res = await db.execute(
        select(OAuthAccount).where(OAuthAccount.provider == provider, OAuthAccount.provider_id == provider_id)
    )
    oauth = res.scalar_one_or_none()
    if oauth:
        user_res = await db.execute(select(User).where(User.id == oauth.user_id))
        return user_res.scalar_one()

    # 2. Same email → link account
    user_res = await db.execute(select(User).where(User.email == email))
    user = user_res.scalar_one_or_none()
    if not user:
        user = User(email=email, name=name, hashed_password=None)
        db.add(user)
        await db.flush()
        db.add(UserPreference(user_id=user.id, notify_in_app=True, notify_push=False))

    db.add(OAuthAccount(user_id=user.id, provider=provider, provider_id=provider_id))
    await db.commit()
    await db.refresh(user)
    return user


def _redirect_error(msg: str) -> RedirectResponse:
    return RedirectResponse(f"{settings.FRONTEND_URL}/login?error={msg}")


# ── Google ──────────────────────────────────────────────

GOOGLE_AUTH_URL     = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL    = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"


@router.get("/google/login")
async def google_login():
    if not settings.GOOGLE_CLIENT_ID:
        return _redirect_error("google_not_configured")
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": f"{settings.APP_BASE_URL}/api/v1/auth/google/callback",
        "response_type": "code",
        "scope": "openid email profile",
        "state": _make_state("google"),
        "access_type": "online",
    }
    return RedirectResponse(GOOGLE_AUTH_URL + "?" + urlencode(params))


@router.get("/google/callback")
async def google_callback(
    code: str = Query(...),
    state: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    if _verify_state(state) != "google":
        return _redirect_error("invalid_state")

    async with httpx.AsyncClient() as client:
        token_res = await client.post(GOOGLE_TOKEN_URL, data={
            "code": code,
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri": f"{settings.APP_BASE_URL}/api/v1/auth/google/callback",
            "grant_type": "authorization_code",
        })
        token_data = token_res.json()
        access_token = token_data.get("access_token")
        if not access_token:
            return _redirect_error("google_token_failed")

        info_res = await client.get(GOOGLE_USERINFO_URL, headers={"Authorization": f"Bearer {access_token}"})
        info = info_res.json()

    if not info.get("email"):
        return _redirect_error("google_no_email")

    user = await _find_or_create_user(db, "google", info["sub"], info["email"], info.get("name"))
    jwt = create_access_token({"sub": str(user.id)})
    resp = RedirectResponse(f"{settings.FRONTEND_URL}/auth/callback?token={jwt}")
    set_auth_cookie(resp, jwt)  # SSO 쿠키 (?token= 병행 유지)
    return resp




# ── Kakao ───────────────────────────────────────────────

KAKAO_AUTH_URL     = "https://kauth.kakao.com/oauth/authorize"
KAKAO_TOKEN_URL    = "https://kauth.kakao.com/oauth/token"
KAKAO_USERINFO_URL = "https://kapi.kakao.com/v2/user/me"


@router.get("/kakao/login")
async def kakao_login():
    if not settings.KAKAO_CLIENT_ID:
        return _redirect_error("kakao_not_configured")
    params = {
        "client_id": settings.KAKAO_CLIENT_ID,
        "redirect_uri": f"{settings.APP_BASE_URL}/api/v1/auth/kakao/callback",
        "response_type": "code",
        "state": _make_state("kakao"),
    }
    return RedirectResponse(KAKAO_AUTH_URL + "?" + urlencode(params))


@router.get("/kakao/callback")
async def kakao_callback(
    code: str = Query(...),
    state: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    if _verify_state(state) != "kakao":
        return _redirect_error("invalid_state")

    async with httpx.AsyncClient() as client:
        data = {
            "grant_type": "authorization_code",
            "client_id": settings.KAKAO_CLIENT_ID,
            "redirect_uri": f"{settings.APP_BASE_URL}/api/v1/auth/kakao/callback",
            "code": code,
        }
        if settings.KAKAO_CLIENT_SECRET:
            data["client_secret"] = settings.KAKAO_CLIENT_SECRET
        token_res = await client.post(
            KAKAO_TOKEN_URL,
            data=data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        token_data = token_res.json()
        access_token = token_data.get("access_token")
        if not access_token:
            return _redirect_error("kakao_token_failed")

        info_res = await client.get(
            KAKAO_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        info = info_res.json()

    kakao_id = info.get("id")
    if not kakao_id:
        return _redirect_error("kakao_no_id")

    account = info.get("kakao_account") or {}
    profile = account.get("profile") or {}
    # 이메일 동의를 안 했거나 미검수 상태면 합성 이메일로 대체 (계정 생성 보장)
    email = account.get("email") or f"kakao_{kakao_id}@kakao.local"
    name = profile.get("nickname")

    user = await _find_or_create_user(db, "kakao", str(kakao_id), email, name)
    jwt = create_access_token({"sub": str(user.id)})
    resp = RedirectResponse(f"{settings.FRONTEND_URL}/auth/callback?token={jwt}")
    set_auth_cookie(resp, jwt)  # SSO 쿠키 (?token= 병행 유지)
    return resp
