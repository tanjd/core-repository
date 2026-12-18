"""Scraper health: adapter self-tests, alert transitions, /health."""

import json
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from telegram.error import TelegramError

from rifugio_alerter import bot
from rifugio_alerter.config import Config
from rifugio_alerter.database import Database, Health
from rifugio_alerter.formatting import format_health
from rifugio_alerter.presets import PRESETS, Hut
from rifugio_alerter.providers import SelfTest, get_provider
from rifugio_alerter.providers import base as pbase
from rifugio_alerter.providers.lagazuoi import validate_calendar
from rifugio_alerter.selftest import FAILS_BEFORE_ALERT, HealthEvent, run_selftest
from tests.test_providers import FIX, mock_http
from tests.test_wizard import make_ctx, make_update

# --- adapter self-tests ----------------------------------------------------------------


NEW_RULE = {"departure": "2027-06-06", "rule": "new_rule"}


def bs_handler(rooms=None, avail=None):
    rooms = [{"room_id": 1}, {"room_id": 2}] if rooms is None else rooms
    avail = (
        avail
        if avail is not None
        else json.loads((FIX / "bsuedtirol_fanes_2027-06.json").read_text())
    )

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=rooms if request.url.path.endswith("/rooms") else avail)

    return handler


async def test_bsuedtirol_selftest_ok(monkeypatch):
    mock_http(monkeypatch, bs_handler())
    assert (await get_provider("bsuedtirol:13308").selftest("")).ok


@pytest.mark.parametrize(
    ("handler", "needle"),
    [
        (bs_handler(rooms=[]), "no rooms"),
        (bs_handler(avail={"error": "x"}), "expected a list"),
        (bs_handler(avail=[{"date": "2027-06-05"}]), "departures"),
        (
            bs_handler(avail=[{"date": "2027-06-05", "departures": [NEW_RULE]}]),
            "unknown departure rule",
        ),
    ],
)  # fmt: skip
async def test_bsuedtirol_selftest_detects_drift(monkeypatch, handler, needle):
    mock_http(monkeypatch, handler)
    result = await get_provider("bsuedtirol:13308").selftest("")
    assert not result.ok and needle in result.detail


async def test_bukly_selftest(monkeypatch):
    page = (FIX / "bukly_scotoni.html").read_text()
    mock_http(monkeypatch, lambda r: httpx.Response(200, text=page))
    prov = get_provider("bukly")
    assert (await prov.selftest("https://scotoni.bukly.com/booking")).ok
    bad = await prov.selftest("https://evil.example/")
    assert not bad.ok and "not a bukly host" in bad.detail
    mock_http(monkeypatch, lambda r: httpx.Response(200, text="<html>redesigned</html>"))
    assert "data-page" in (await prov.selftest("https://scotoni.bukly.com/booking")).detail


def test_lagazuoi_validate_calendar():
    html = (FIX / "lagazuoi_2027-06.html").read_text()
    assert validate_calendar(html).ok
    broken = html.replace('<td class="chiuso" valign="top">1</td>', "", 1)
    result = validate_calendar(broken)
    assert not result.ok and "29 day cells for a 30-day month" in result.detail
    assert not validate_calendar("<html></html>").ok


# --- transitions -----------------------------------------------------------------------


class Flaky:
    results: list[SelfTest] = []

    async def check(self, url, night, party_size): ...

    async def selftest(self, url):
        r = self.results.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


@pytest.fixture(autouse=True)
def no_presets(monkeypatch):
    """`selftest_all` also probes PRESETS; keep these tests off the live sites."""
    monkeypatch.setattr(bot, "PRESETS", {})


@pytest.fixture
def flaky(monkeypatch):
    monkeypatch.setitem(pbase._REGISTRY, "flaky", lambda: Flaky())
    return Flaky


async def test_alerts_once_after_consecutive_failures_then_on_recovery(flaky):
    db = Database(":memory:")
    bad, good = SelfTest(False, "markup changed"), SelfTest(True, "fine")
    flaky.results = [good, bad, bad, bad, good, good]
    events = [(await run_selftest(db, "flaky", "https://h.test/"))[1] for _ in range(6)]
    assert events == [
        HealthEvent.NONE,  # ok
        HealthEvent.NONE,  # 1st failure: could be a blip
        HealthEvent.BROKEN,  # 2nd consecutive failure
        HealthEvent.NONE,  # still broken: don't repeat the alert
        HealthEvent.RECOVERED,
        HealthEvent.NONE,
    ]
    assert FAILS_BEFORE_ALERT == 2


async def test_exception_in_selftest_counts_as_failure(flaky):
    db = Database(":memory:")
    flaky.results = [RuntimeError("boom")]
    result, _ = await run_selftest(db, "flaky", "https://h.test/")
    assert not result.ok and "RuntimeError: boom" in result.detail
    assert db.get_health("flaky h.test").consecutive_failures == 1


# --- bot integration -------------------------------------------------------------------


def watch_on(ctx, chat="1", hut="Rifugio Fanes", night="2027-06-23"):
    from datetime import date

    return ctx.bot_data["db"].add_watch(
        chat, hut, date.fromisoformat(night), 2, "flaky", "https://h.test/"
    )


async def test_selftest_job_alerts_every_chat_watching_the_broken_site(flaky):
    ctx = make_ctx()
    watch_on(ctx, "1")
    watch_on(ctx, "2", hut="Rifugio Fanes", night="2027-06-24")
    flaky.results = [SelfTest(False, "markup changed")] * 2
    await bot.selftest_all(ctx)
    assert ctx.bot.sent == []  # first failure: no alert yet
    await bot.selftest_all(ctx)
    assert sorted(m["chat_id"] for m in ctx.bot.sent) == ["1", "2"]
    assert (
        "Scraper broken: Fanes" in ctx.bot.sent[0]["text"]
        and "markup changed" in ctx.bot.sent[0]["text"]
    )
    flaky.results = [SelfTest(True, "")]
    ctx.bot.sent.clear()
    await bot.selftest_all(ctx)
    assert all("recovered" in m["text"] for m in ctx.bot.sent) and len(ctx.bot.sent) == 2


async def test_unwatched_presets_are_probed_and_only_admins_hear(flaky, monkeypatch):
    monkeypatch.setattr(
        bot, "PRESETS", {"x": Hut("Rifugio Nobody", "flaky", "https://nobody.test/")}
    )
    ctx = make_ctx(admins=["9"])
    watch_on(ctx, "1")  # a watcher on a different site; must not hear about Nobody
    # targets run in order: the watched site first, then the unwatched preset
    flaky.results = [SelfTest(True, ""), SelfTest(False, "gone")] * 2
    await bot.selftest_all(ctx)
    await bot.selftest_all(ctx)  # 2nd consecutive failure of the preset -> BROKEN
    sent = [(m["chat_id"], m["text"]) for m in ctx.bot.sent]
    assert sent and all(c == "9" for c, _ in sent)
    assert any("Nobody" in t and "gone" in t for _, t in sent)
    assert ctx.bot_data["db"].get_health("flaky nobody.test") is not None


async def test_unwatched_preset_without_admins_is_probed_but_nobody_is_messaged(flaky, monkeypatch):
    monkeypatch.setattr(
        bot, "PRESETS", {"x": Hut("Rifugio Nobody", "flaky", "https://nobody.test/")}
    )
    ctx = make_ctx()
    flaky.results = [SelfTest(False, "gone")] * 3
    for _ in range(3):
        await bot.selftest_all(ctx)
    assert ctx.bot.sent == []
    assert ctx.bot_data["db"].get_health("flaky nobody.test").consecutive_failures == 3


async def test_undelivered_broken_alert_is_retried(flaky):
    ctx = make_ctx()
    watch_on(ctx)

    async def failing_send(**kw):
        raise TelegramError("blocked")

    ctx.bot.send_message = failing_send
    flaky.results = [SelfTest(False, "x")] * 3
    await bot.selftest_all(ctx)
    await bot.selftest_all(ctx)  # alert attempted, nobody got it
    assert ctx.bot_data["db"].get_health("flaky h.test").alerted is False
    sent = []

    async def ok_send(**kw):
        sent.append(kw)

    ctx.bot.send_message = ok_send
    await bot.selftest_all(ctx)  # still failing -> alerts again
    assert len(sent) == 1


async def test_health_command_shows_only_the_callers_sites(flaky):
    ctx = make_ctx()
    ctx.bot_data["config"] = Config()
    watch_on(ctx, "1")
    ctx.bot_data["db"].add_watch(
        "2",
        "Rifugio Other",
        __import__("datetime").date(2027, 6, 1),
        2,
        "flaky",
        "https://other.test/",
    )
    flaky.results = [SelfTest(False, "markup changed")]
    await bot.selftest_all(ctx)
    upd = make_update(text="/health", chat_id=1)
    await bot.cmd_health(upd, ctx)
    text = upd.message.reply_text.call_args.args[0]
    assert "Fanes" in text and "failing (1" in text and "Other" not in text
    assert upd.message.reply_text.call_args.kwargs["reply_markup"] is bot.HEALTH_BUTTON


def test_format_health_states():
    now = datetime(2026, 12, 15, 12, tzinfo=UTC)
    iso = lambda **kw: (now - timedelta(**kw)).isoformat()  # noqa: E731
    rows = [
        (["Fanes"], Health("k", True, "", iso(minutes=5), iso(minutes=5), 0, False)),
        (["Scotoni"], Health("k", False, "no <script>", iso(minutes=1), iso(hours=3), 4, True)),
        (["Lagazuoi"], None),
    ]
    text = format_health(rows, now)
    assert "✅ <b>Fanes</b> · ok · 5m ago" in text
    assert "❌ <b>Scotoni</b> · failing (4×) · last ok 3h ago" in text
    assert "no &lt;script&gt;" in text and "⚪ <b>Lagazuoi</b> · not tested yet" in text
    assert "nothing to test" in format_health([], now)


async def test_planyo_selftest(monkeypatch):
    def feed(request):
        start = request.url.params["start"]
        row = {"resourceId": "1", "start": f"{start}T00:00:00+02:00", "av": 0, "item_type": "av"}
        return httpx.Response(200, text="cb(" + json.dumps([row]) + ");")

    mock_http(monkeypatch, feed)
    prov = get_provider("planyo:67368")
    assert (await prov.selftest("")).ok
    mock_http(monkeypatch, lambda r: httpx.Response(200, text="<html>changed</html>"))
    bad = await prov.selftest("")
    assert not bad.ok and "JSONP" in bad.detail
    mock_http(monkeypatch, lambda r: httpx.Response(200, text="cb([]);"))
    assert "wrong id" in (await prov.selftest("")).detail


@pytest.mark.parametrize("key", list(PRESETS))
async def test_every_preset_selftest_passes_on_a_healthy_site(monkeypatch, key):
    """Each preset's spec resolves and its self-test accepts a healthy response."""
    hut = PRESETS[key]
    if hut.provider.startswith("bsuedtirol"):
        mock_http(monkeypatch, bs_handler())
    elif hut.provider == "bukly":
        page = (FIX / "bukly_scotoni.html").read_text()
        mock_http(monkeypatch, lambda r: httpx.Response(200, text=page))
    elif hut.provider == "lagazuoi":
        pytest.skip("covered by test_lagazuoi_validate_calendar (multi-request, month-dependent)")
    elif hut.provider.startswith("planyo"):

        def feed(request):
            start = request.url.params["start"]
            row = {
                "resourceId": "1",
                "start": f"{start}T00:00:00+02:00",
                "av": 0,
                "item_type": "av",
            }
            return httpx.Response(200, text="cb(" + json.dumps([row]) + ");")

        mock_http(monkeypatch, feed)
    else:
        pytest.fail(f"no healthy-site fixture for provider {hut.provider!r}: add one")
    result = await get_provider(hut.provider).selftest(hut.url)
    assert result.ok, result.detail
