"""인증 쿠키 헬퍼 — waverader.com 단일출처 SSO.

로그인/ OAuth 콜백에서 JWT를 httpOnly 쿠키로 심으면, `/`, `/echo/`, `/wiki/`
어디서 `/api/*`를 호출해도 브라우저가 자동 첨부한다(SSO). 기존 Authorization:
Bearer 흐름과 병행되므로 하위호환된다.
"""

from fastapi import Response

from app.config import settings


def set_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.AUTH_COOKIE_NAME,
        value=token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        domain=settings.AUTH_COOKIE_DOMAIN or None,
        path="/",
    )


def clear_auth_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.AUTH_COOKIE_NAME,
        domain=settings.AUTH_COOKIE_DOMAIN or None,
        path="/",
    )
