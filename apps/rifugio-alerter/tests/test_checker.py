from datetime import date

import pytest

from rifugio_alerter.checker import FAILURE_ALERT_THRESHOLD, Event, run_check
from rifugio_alerter.database import Database
from rifugio_alerter.providers import Availability
from rifugio_alerter.providers import base as pbase


class Scripted:
    def __init__(self, results):
        self.results = list(results)

    async def check(self, url, night, party_size):
        r = self.results.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


@pytest.fixture
def db():
    return Database(":memory:")


def _setup(db, monkeypatch, results):
    provider = Scripted(results)
    monkeypatch.setitem(pbase._REGISTRY, "scripted", lambda: provider)
    wid = db.add_watch("1", "Rifugio X", date(2027, 7, 10), 2, "scripted", "http://x")
    return wid


async def _run(db, wid):
    return await run_check(db, next(w for w in db.list_watches() if w.id == wid))


async def test_alerts_only_on_transition(db, monkeypatch):
    wid = _setup(db, monkeypatch, [Availability(False), Availability(True), Availability(True)])
    assert (await _run(db, wid)).event is Event.NONE
    assert (await _run(db, wid)).event is Event.OPENED
    assert (await _run(db, wid)).event is Event.NONE


async def test_first_check_available_alerts(db, monkeypatch):
    wid = _setup(db, monkeypatch, [Availability(True)])
    assert (await _run(db, wid)).event is Event.OPENED


async def test_unknown_does_not_change_status_or_fake_open(db, monkeypatch):
    wid = _setup(db, monkeypatch, [Availability(False), RuntimeError("boom"), Availability(False)])
    await _run(db, wid)
    assert (await _run(db, wid)).event is Event.NONE
    assert db.list_watches()[0].last_status is False
    assert (await _run(db, wid)).event is Event.NONE


async def test_repeated_failures_alert_once(db, monkeypatch):
    wid = _setup(db, monkeypatch, [RuntimeError("x")] * (FAILURE_ALERT_THRESHOLD + 2))
    events = [(await _run(db, wid)).event for _ in range(FAILURE_ALERT_THRESHOLD + 2)]
    assert events.count(Event.BROKEN) == 1
    assert events[FAILURE_ALERT_THRESHOLD - 1] is Event.BROKEN


def test_unknown_provider_raises():
    with pytest.raises(ValueError, match="Unknown provider"):
        pbase.get_provider("nope")


async def test_reset_status_lets_a_failed_alert_retry(db, monkeypatch):
    wid = _setup(db, monkeypatch, [Availability(True), Availability(True)])
    assert (await _run(db, wid)).event is Event.OPENED
    db.reset_status(wid)  # what bot.check_all does when the Telegram send fails
    assert (await _run(db, wid)).event is Event.OPENED


async def test_check_logs_result(db, monkeypatch, caplog):
    wid = _setup(db, monkeypatch, [Availability(False), RuntimeError("boom")])
    with caplog.at_level("INFO", logger="rifugio_alerter.checker"):
        await _run(db, wid)
        await _run(db, wid)
    assert any("-> full" in r.message and r.levelname == "INFO" for r in caplog.records)
    assert any(
        "-> UNKNOWN (RuntimeError: boom)" in r.message and r.levelname == "WARNING"
        for r in caplog.records
    )
