from pydantic import BaseModel, EmailStr
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_user
from app.core.auth_cookie import clear_auth_cookie, set_auth_cookie
from app.core.database import get_db
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.preference import UserPreference
from app.models.user import User

router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str | None = None
    notify_in_app: bool = True
    notify_push: bool = False


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    email: str
    name: str | None
    plan: str
    is_admin: bool = False
    notify_in_app: bool = True
    notify_push: bool = False

    model_config = {"from_attributes": True}


class ChangePasswordRequest(BaseModel):
    current_password: str | None = None  # OAuth 최초 설정 시 없을 수 있음
    new_password: str


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(User).where(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(email=req.email, hashed_password=get_password_hash(req.password), name=req.name)
    db.add(user)
    await db.flush()

    pref = UserPreference(user_id=user.id, notify_in_app=req.notify_in_app, notify_push=req.notify_push)
    db.add(pref)
    await db.commit()
    await db.refresh(user)

    return UserResponse(
        id=user.id, email=user.email, name=user.name, plan=user.plan,
        notify_in_app=pref.notify_in_app, notify_push=pref.notify_push,
    )


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalar_one_or_none()
    if not user or not user.hashed_password or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token(data={"sub": str(user.id)})
    set_auth_cookie(response, token)  # SSO 쿠키 (Bearer 응답과 병행)
    return TokenResponse(access_token=token)


@router.post("/logout")
async def logout(response: Response):
    """SSO 쿠키 삭제 — 3개 서비스 동시 로그아웃."""
    clear_auth_cookie(response)
    return {"ok": True}


@router.get("/me", response_model=UserResponse)
async def get_me(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(UserPreference).where(UserPreference.user_id == user.id))
    pref = res.scalar_one_or_none()
    return UserResponse(
        id=user.id, email=user.email, name=user.name, plan=user.plan, is_admin=user.is_admin,
        notify_in_app=pref.notify_in_app if pref else True,
        notify_push=pref.notify_push if pref else False,
    )


@router.post("/change-password")
async def change_password(
    req: ChangePasswordRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """암호 변경. 기존 비밀번호가 있으면 현재 비밀번호 확인 필요(OAuth 계정은 최초 설정 허용)."""
    if len(req.new_password) < 8:
        raise HTTPException(status_code=400, detail="비밀번호는 8자 이상이어야 합니다")
    if user.hashed_password:
        if not req.current_password or not verify_password(req.current_password, user.hashed_password):
            raise HTTPException(status_code=400, detail="현재 비밀번호가 올바르지 않습니다")
    user.hashed_password = get_password_hash(req.new_password)
    await db.commit()
    return {"ok": True}


@router.delete("/me")
async def delete_account(
    response: Response,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """회원 탈퇴 — 연관 데이터 정리 후 계정 삭제, SSO 쿠키 제거."""
    from sqlalchemy import text

    uid = user.id
    # user_id 컬럼을 가진 모든 테이블에서 해당 유저 행 제거 (users 제외) → FK 충돌 방지
    tables = await db.execute(text("""
        SELECT table_name FROM information_schema.columns
        WHERE column_name = 'user_id' AND table_schema = 'public'
    """))
    for (tbl,) in tables.fetchall():
        await db.execute(text(f'DELETE FROM "{tbl}" WHERE user_id = :uid'), {"uid": uid})
    await db.execute(text("DELETE FROM users WHERE id = :uid"), {"uid": uid})
    await db.commit()

    clear_auth_cookie(response)
    return {"ok": True}
