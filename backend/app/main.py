from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.v1 import stocks, wave_analysis, entry_grade, alerts, portfolio, auth, dashboard, fundamentals, scenarios, websocket, economic_calendar, watchlist, preferences, oauth, push, analytics, blog, wiki
from app.config import settings
from app.core.database import engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="주식 시장의 파동 언어를 읽는 AI 솔루션",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API v1 routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(stocks.router, prefix="/api/v1/stocks", tags=["stocks"])
app.include_router(wave_analysis.router, prefix="/api/v1/wave", tags=["wave-analysis"])
app.include_router(entry_grade.router, prefix="/api/v1/grade", tags=["entry-grade"])
app.include_router(alerts.router, prefix="/api/v1/alerts", tags=["alerts"])
app.include_router(portfolio.router, prefix="/api/v1/portfolio", tags=["portfolio"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["dashboard"])
app.include_router(fundamentals.router, prefix="/api/v1/fundamentals", tags=["fundamentals"])
app.include_router(scenarios.router, prefix="/api/v1/scenarios", tags=["scenarios"])
app.include_router(websocket.router, prefix="/ws", tags=["websocket"])
app.include_router(economic_calendar.router, prefix="/api/v1/economic-calendar", tags=["economic-calendar"])
app.include_router(watchlist.router, prefix="/api/v1/watchlist", tags=["watchlist"])
app.include_router(preferences.router, prefix="/api/v1/preferences", tags=["preferences"])
app.include_router(oauth.router, prefix="/api/v1/auth", tags=["oauth"])
app.include_router(push.router, prefix="/api/v1/push", tags=["push"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])
app.include_router(blog.router, prefix="/api/v1/blog", tags=["blog"])
app.include_router(wiki.router, prefix="/api/v1/wiki", tags=["wiki"])


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": settings.APP_NAME, "version": settings.APP_VERSION}
