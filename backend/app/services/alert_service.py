"""Alert service - evaluates alert rules and dispatches notifications."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.alert import AlertConfig, AlertHistory


async def check_and_fire_alerts(db: AsyncSession, ticker: str, event_type: str, message: str) -> int:
    """Check alert configs for a given ticker/event, create history records, and send push if configured."""
    result = await db.execute(
        select(AlertConfig).where(
            AlertConfig.ticker == ticker,
            AlertConfig.alert_type == event_type,
            AlertConfig.is_active.is_(True),
        )
    )
    configs = result.scalars().all()

    push_user_ids: set[int] = set()

    for config in configs:
        db.add(AlertHistory(
            user_id=config.user_id,
            ticker=ticker,
            alert_type=event_type,
            message=message,
        ))
        if config.channel == "push":
            push_user_ids.add(config.user_id)

    if configs:
        await db.commit()

    if push_user_ids:
        from app.services.push_service import send_push_to_user  # noqa: PLC0415
        for user_id in push_user_ids:
            await send_push_to_user(
                db=db,
                user_id=user_id,
                title=f"WaveReader: {ticker} 변화 감지",
                body=message,
                url=f"/dashboard?ticker={ticker}",
            )

    return len(configs)
