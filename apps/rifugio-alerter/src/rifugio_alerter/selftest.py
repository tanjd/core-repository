"""Scraper health: run each adapter's structural self-test and decide when to alert."""

import logging
from datetime import UTC, datetime
from enum import Enum
from urllib.parse import urlsplit

from rifugio_alerter.database import Database
from rifugio_alerter.providers import SelfTest, get_provider

logger = logging.getLogger(__name__)

FAILS_BEFORE_ALERT = 2  # consecutive failed self-tests (rides out one-off network blips)


class HealthEvent(Enum):
    NONE = "none"
    BROKEN = "broken"  # just reached FAILS_BEFORE_ALERT
    RECOVERED = "recovered"  # healthy again after an alert was sent


def health_key(provider: str, url: str) -> str:
    """One health record per adapter spec + site (Bukly huts differ by host)."""
    return f"{provider} {urlsplit(url).netloc}"


async def probe(provider: str, url: str) -> SelfTest:
    """Run the adapter's self-test; any exception is a failed test, not a crash."""
    try:
        return await get_provider(provider).selftest(url)
    except Exception as exc:  # noqa: BLE001 - network/parse errors are exactly what we report
        logger.debug("selftest raised for %s", provider, exc_info=True)
        return SelfTest(False, f"{type(exc).__name__}: {exc}")


async def run_selftest(db: Database, provider: str, url: str) -> tuple[SelfTest, HealthEvent]:
    key = health_key(provider, url)
    result = await probe(provider, url)
    prev = db.get_health(key)
    failures = 0 if result.ok else (prev.consecutive_failures if prev else 0) + 1
    was_alerted = bool(prev and prev.alerted)

    event, alerted = HealthEvent.NONE, was_alerted
    if not result.ok and failures >= FAILS_BEFORE_ALERT and not was_alerted:
        event, alerted = HealthEvent.BROKEN, True
    elif result.ok and was_alerted:
        event, alerted = HealthEvent.RECOVERED, False

    db.record_health(key, result.ok, result.detail, datetime.now(UTC).isoformat(), alerted)
    log = logger.info if result.ok else logger.warning
    log("selftest %s -> %s (%s)", key, "ok" if result.ok else "FAILED", result.detail)
    return result, event
