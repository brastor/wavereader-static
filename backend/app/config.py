from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_NAME: str = "WaveReader"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = False

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://wavereader:wavereader@localhost:5432/wavereader"
    DATABASE_SYNC_URL: str = "postgresql://wavereader:wavereader@localhost:5432/wavereader"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Celery
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # JWT
    SECRET_KEY: str = "change-this-in-production-use-a-real-secret-key"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days (포털 SSO 세션 수명)
    ALGORITHM: str = "HS256"

    # Auth cookie (waverader.com 단일출처 SSO — /, /echo/, /wiki/ 공유)
    AUTH_COOKIE_NAME: str = "access_token"
    AUTH_COOKIE_SECURE: bool = True      # HTTPS 전용 (로컬 http 개발 시 .env로 false)
    AUTH_COOKIE_SAMESITE: str = "lax"    # 동일출처 전송 + OAuth 리다이렉트 허용, 크로스사이트 POST 차단
    AUTH_COOKIE_DOMAIN: str = ""         # 빈 값 = host-only. 서브도메인 확장 시 ".waverader.com"

    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:8000"]

    # 분석 이력(wave_analysis·entry_grades) 보관 일수. 0 = 삭제하지 않음
    ANALYSIS_RETENTION_DAYS: int = 0

    # External API keys
    FINNHUB_API_KEY: str = ""
    DART_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""

    # URLs (OAuth redirect URI 기준)
    APP_BASE_URL: str = "https://waverader.com"
    FRONTEND_URL: str = "https://waverader.com"

    # Google OAuth — https://console.cloud.google.com → API & Services → OAuth 2.0
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    KAKAO_CLIENT_ID: str = ""
    KAKAO_CLIENT_SECRET: str = ""

    # Web Push VAPID — npx web-push generate-vapid-keys 로 생성
    VAPID_PUBLIC_KEY: str = ""
    VAPID_PRIVATE_KEY: str = ""
    VAPID_EMAIL: str = "mailto:admin@waverader.com"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8", "extra": "ignore"}


settings = Settings()
