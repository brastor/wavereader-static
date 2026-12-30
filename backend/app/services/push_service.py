"""Web Push notification sender via VAPID."""

import asyncio
import json
import logging
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.oauth import PushSubscription

logger = logging.getLogger(__name__)
_executor = ThreadPoolExecutor(max_workers=4)

PUSH_HOSTS = ("fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com")
PUSH_SUFFIXES = (".notify.windows.com", ".push.apple.com")


def is_push_endpoint(url: str) -> bool:
    """Browser push services only: https, a known host, no port or credentials."""
    try:
        u = urlsplit(url)
    except ValueError:
        return False
    host = (u.hostname or "").lower()
    return (u.scheme == "https" and u.port is None and not u.username and len(url) <= 1024
            and (host in PUSH_HOSTS or host.endswith(PUSH_SUFFIXES)))


def _send_one(endpoint: str, p256dh: str, auth: str, payload: dict) -> bool:
    if not is_push_endpoint(endpoint):
        return False
    try:
        from pywebpush import webpush, WebPushException  # noqa: PLC0415
        webpush(
            subscription_info={"endpoint": endpoint, "keys": {"p256dh": p256dh, "auth": auth}},
            data=json.dumps(payload),
            vapid_private_key=settings.VAPID_PRIVATE_KEY,
            vapid_claims={"sub": settings.VAPID_EMAIL},
            timeout=10,
        )
        return True
    except Exception as exc:
        logger.debug("Push send failed (%s): %s", endpoint[:40], exc)
        return False


async def send_push_to_user(
    db: AsyncSession,
    user_id: int,
    title: str,
    body: str,
    url: str = "/alerts",
) -> None:
    if not settings.VAPID_PRIVATE_KEY:
        return

    result = await db.execute(select(PushSubscription).where(PushSubscription.user_id == user_id))
    subs = result.scalars().all()
    if not subs:
        return

    payload = {"title": title, "body": body, "url": url}
    loop = asyncio.get_event_loop()
    dead_ids: list[int] = []

    for sub in subs:
        ok = await loop.run_in_executor(_executor, _send_one, sub.endpoint, sub.p256dh, sub.auth, payload)
        if not ok:
            dead_ids.append(sub.id)

    for dead_id in dead_ids:
        res = await db.execute(select(PushSubscription).where(PushSubscription.id == dead_id))
        dead_sub = res.scalar_one_or_none()
        if dead_sub:
            await db.delete(dead_sub)
    if dead_ids:
        await db.commit()
