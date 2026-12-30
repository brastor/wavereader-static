"""Celery task scheduler for data pipeline operations.

Schedules:
- Daily OHLCV collection after market close (16:00 KST)
- Supply/demand data collection (16:30 KST)
- Weekly/Monthly aggregation (weekend)
"""

from celery.schedules import crontab


PIPELINE_SCHEDULE = {
    # Daily data collection after market close
    "collect-daily-ohlcv": {
        "task": "app.tasks.collect_daily_data",
        "schedule": crontab(hour=16, minute=0),
        "options": {"queue": "data_pipeline"},
    },
    # Daily model inference
    "run-daily-inference": {
        "task": "app.tasks.run_daily_inference",
        "schedule": crontab(hour=16, minute=30),
        "options": {"queue": "inference"},
    },
    # Weekly model performance check (Sunday 10:00)
    "weekly-model-check": {
        "task": "app.tasks.check_model_performance",
        "schedule": crontab(hour=10, minute=0, day_of_week="sunday"),
        "options": {"queue": "monitoring"},
    },
}
