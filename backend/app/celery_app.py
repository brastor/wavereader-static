from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery = Celery(
    "wavereader",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.tasks"],
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Seoul",
    enable_utc=True,
    # 안정성: worker 다운 시 task 재큐잉
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_track_started=True,
    # beat 스케줄 파일 위치 (docker-compose beatdata 볼륨과 일치)
    beat_schedule_filename="/var/celery/celerybeat-schedule",
)

# Scheduled tasks (한국 장 시간: 09:00~15:30 KST, 평일만)
celery.conf.beat_schedule = {
    # ── 대시보드 캐시 워밍 (10분마다) ─────────────────────────────
    # 무거운 dashboard/summary 집계를 미리 계산해 Redis에 저장 → 사용자 무대기
    "warm-dashboard-cache": {
        "task": "app.tasks.warm_dashboard_cache",
        "schedule": crontab(minute="*/10"),
    },
    # ── 미국 장 마감 후 (KST 기준, 미국 ET 전날 마감) ─────────────
    # 06:30 KST 화~토 (미국 ET 전일 21:30 = 당일 종가 확정 후)
    "us-data-collection": {
        "task": "app.tasks.collect_us_data",
        "schedule": crontab(hour=6, minute=30, day_of_week="2-6"),
    },
    # 07:00 KST: 미국 종목 파동 분석 (US 데이터 수집 완료 후)
    "us-inference": {
        "task": "app.tasks.run_daily_inference",
        "schedule": crontab(hour=7, minute=0, day_of_week="2-6"),
        "args": ("US",),
    },
    # ── 장중 실시간 가격 (Naver API, 5분 간격) ─────────────────────
    # 09:00~15:55 KST 평일: 태스크 내부에서 15:35 이후 자동 스킵
    "krx-realtime-prices": {
        "task": "app.tasks.update_krx_realtime_prices",
        "schedule": crontab(minute="*/5", hour="9,10,11,12,13,14,15", day_of_week="1-5"),
    },

    # ── 평일 장 마감 후 ───────────────────────────────────────────
    # 15:40 KST: 종가 확정 + W/M 집계 + 펀더멘탈 계산
    "daily-data-collection": {
        "task": "app.tasks.collect_daily_data",
        "schedule": crontab(hour=15, minute=40, day_of_week="1-5"),
    },
    # 15:50 KST: 시가총액 수집 (Naver Finance 목록 스크래핑)
    "krx-market-caps": {
        "task": "app.tasks.collect_krx_market_caps",
        "schedule": crontab(hour=15, minute=50, day_of_week="1-5"),
    },
    # 16:00 KST: 파동 분석 + 등급 계산 (OHLCV 수집 완료 후)
    "daily-inference": {
        "task": "app.tasks.run_daily_inference",
        "schedule": crontab(hour=16, minute=0, day_of_week="1-5"),
        "args": ("KR",),
    },
    # 07:15 KST 화~토: 미국 종목 알림 평가 (US inference 완료 후)
    "alert-evaluation-us": {
        "task": "app.tasks.evaluate_alerts",
        "schedule": crontab(hour=7, minute=15, day_of_week="2-6"),
        "args": ("US",),
    },
    # 16:15 KST 월~금: 한국·일본 종목 알림 평가
    "alert-evaluation": {
        "task": "app.tasks.evaluate_alerts",
        "schedule": crontab(hour=16, minute=15, day_of_week="1-5"),
    },
    # ── 일본 시장 (TSE 15:30 JST = KST 15:30, 한국과 동일) ──────────
    # 16:10 KST 평일: 일본 종가 확정 후 OHLCV 수집
    "japan-data-collection": {
        "task": "app.tasks.collect_japan_data",
        "schedule": crontab(hour=16, minute=10, day_of_week="1-5"),
    },
    # 16:20 KST: 일본 종목 파동 분석 (Japan OHLCV 수집 완료 후)
    "japan-inference": {
        "task": "app.tasks.run_daily_inference",
        "schedule": crontab(hour=16, minute=20, day_of_week="1-5"),
        "args": ("JP",),
    },

    # ── 분석 이력 정리 (ANALYSIS_RETENTION_DAYS > 0 일 때만 삭제) ──
    "prune-analysis-history": {
        "task": "app.tasks.prune_analysis_history",
        "schedule": crontab(hour=4, minute=0),
    },

    # ── 경제지표 캘린더 (ForexFactory) ────────────────────────────
    # 매일 오전 7:00 KST: 당일 + 1주일치 경제지표 갱신
    "economic-calendar-daily": {
        "task": "app.tasks.fetch_economic_calendar",
        "schedule": crontab(hour=7, minute=0),
    },
    # 매일 장 마감 후 16:30 KST: 당일 실제값(actual) 업데이트
    "economic-calendar-actual": {
        "task": "app.tasks.fetch_economic_calendar",
        "schedule": crontab(hour=16, minute=30, day_of_week="1-5"),
    },

    # ── 블로그 RSS 수집 (Naver 주식분석 카테고리) ────────────────────
    # 매 4시간(0·4·8·12·16·20시 KST): 주식분석 카테고리 신규 글 반영
    "fetch-blog-posts": {
        "task": "app.tasks.fetch_blog_posts",
        "schedule": crontab(minute=0, hour="*/4"),
    },

    # ── 연간 실적/추정 수집 (DART + FnGuide) ──────────────────────
    # 매주 토요일 08:00 KST: 전체 종목 연간 펀더멘탈 갱신
    # (DART 사업보고서 제출 완료 시점 반영, FnGuide 추정치 주기 업데이트)
    "annual-fundamentals-weekly": {
        "task": "app.tasks.collect_annual_fundamentals",
        "schedule": crontab(hour=8, minute=0, day_of_week="6"),  # 토요일
    },
}
