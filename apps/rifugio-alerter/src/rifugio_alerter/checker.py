"""Run one check for a watch and decide what (if anything) to tell the user."""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from enum import Enum

from rifugio_alerter.database import Database, Watch
from rifugio_alerter.providers import Availability, get_provider

logger = logging.getLogger(__name__)

FAILURE_ALERT_THRESHOLD = 5


class Event(Enum):
    NONE = "none"
    OPENED = "opened"  # full/unknown -> available
    BROKEN = "broken"  # N consecutive failures (alerted once, at the threshold)


@dataclass(frozen=True)
class Outcome:
    event: Event
    detail: str = ""


async def run_check(db: Database, watch: Watch) -> Outcome:
    """Check one watch, persist the result, and return the alert-worthy event if any.

    Alerts on transitions only: a watch that stays available does not re-alert. A first-ever
    check that finds space counts as OPENED (the user wants to know). Unknown results never
    flip the stored status, so a flaky scraper can't fake an "opened" later.
    """
    try:
        result = await get_provider(watch.provider).check(watch.url, watch.night, watch.party_size)
    except Exception as exc:  # noqa: BLE001 - any adapter failure is just "unknown"
        result = Availability(None, f"{type(exc).__name__}: {exc}")
        logger.debug("adapter %s raised for watch #%s", watch.provider, watch.id, exc_info=True)

    now = datetime.now(UTC).isoformat()
    failures = watch.consecutive_failures + 1 if result.available is None else 0
    db.record_check(watch.id, result.available, now, failures)
    label = {True: "OPEN", False: "full", None: "UNKNOWN"}[result.available]
    log = logger.warning if result.available is None else logger.info
    log(
        "check #%s %s %s x%s [%s] -> %s%s",
        watch.id,
        watch.hut,
        watch.night,
        watch.party_size,
        watch.provider,
        label,
        f" ({result.detail})" if result.detail else "",
    )

    if result.available is None:
        if failures == FAILURE_ALERT_THRESHOLD:
            logger.error("watch #%s %s failed %s times in a row", watch.id, watch.hut, failures)
            return Outcome(Event.BROKEN, result.detail)
        return Outcome(Event.NONE, result.detail)
    if result.available and watch.last_status is not True:
        logger.info("watch #%s %s opened on %s", watch.id, watch.hut, watch.night)
        return Outcome(Event.OPENED, result.detail)
    return Outcome(Event.NONE, result.detail)
