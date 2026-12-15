from datetime import UTC, date, datetime, timedelta

from rifugio_alerter.bot import COMMANDS, build_application
from rifugio_alerter.config import Config
from rifugio_alerter.database import Watch
from rifugio_alerter.formatting import ago, fmt_night, format_alert, format_broken, format_list

NOW = datetime(2026, 12, 15, 12, 0, tzinfo=UTC)


def watch(**kw) -> Watch:
    base = dict(
        id=1,
        chat_id="1",
        hut="Rifugio Scotoni",
        night=date(2027, 6, 23),
        party_size=2,
        provider="bukly",
        url="https://scotoni.bukly.com/booking?a=1&b=2",
        last_status=False,
        last_checked=(NOW - timedelta(minutes=3)).isoformat(),
        consecutive_failures=0,
    )
    return Watch(**{**base, **kw})


def test_fmt_night():
    assert fmt_night(date(2027, 6, 23)) == "Wed 23 Jun 2027"


def test_ago():
    assert ago(None, NOW) == ""
    assert ago((NOW - timedelta(seconds=5)).isoformat(), NOW) == "just now"
    assert ago((NOW - timedelta(minutes=3)).isoformat(), NOW) == "3m ago"
    assert ago((NOW - timedelta(hours=5)).isoformat(), NOW) == "5h ago"
    assert ago((NOW - timedelta(days=2)).isoformat(), NOW) == "2d ago"


def test_list_groups_by_night_with_icons_and_escaped_links():
    text = format_list(
        [
            watch(id=2, hut="Albergo Rifugio Pederu", night=date(2027, 6, 22)),
            watch(id=1, last_status=True),
            watch(id=3, hut="Rifugio Fanes", last_status=None, last_checked=None),
        ],
        NOW,
    )
    first, second = text.split("\n\n")
    assert first.startswith("\U0001f4c5 <b>Tue 22 Jun 2027</b>") and "Pedu" not in first
    assert "Pederu</a>" in first  # "Albergo Rifugio " prefix stripped
    assert "\U0001f7e2" in second and "\U0001f534" not in second.split("\n")[1]  # Fanes first
    assert "\u26aa" in second and "not checked yet" in second
    assert 'href="https://scotoni.bukly.com/booking?a=1&amp;b=2"' in second


def test_list_flags_failing_checks_and_empty_state():
    assert "check failing (3\u00d7)" in format_list([watch(consecutive_failures=3)], NOW)
    assert format_list([]).startswith("No watches yet")


def test_alert_and_broken_escape_html():
    assert "<i>" not in format_alert(watch())
    assert "&lt;b&gt;" in format_alert(watch(), "<b>2 beds</b>")
    assert "&amp;" in format_broken(watch(hut="A & B"), "x")


def test_application_registers_menu_and_button_handler():
    app = build_application(Config(telegram_bot_token="123:abc", db_path=":memory:"))
    assert {c.command for c in COMMANDS} == {"list", "check", "watch", "unwatch", "start", "health"}
    assert app.post_init is not None
    assert app.job_queue.get_jobs_by_name("check_all")


async def test_error_handler_logs_network_errors_briefly(caplog):
    from types import SimpleNamespace

    from telegram.error import TimedOut

    from rifugio_alerter.bot import on_error

    ctx = SimpleNamespace(error=TimedOut("Timed out"))
    with caplog.at_level("WARNING", logger="rifugio_alerter.bot"):
        await on_error(None, ctx)
    [rec] = caplog.records
    assert rec.levelname == "WARNING" and rec.exc_info is None and "TimedOut" in rec.message


async def test_error_handler_logs_other_errors_with_traceback(caplog):
    from types import SimpleNamespace

    from rifugio_alerter.bot import on_error

    with caplog.at_level("ERROR", logger="rifugio_alerter.bot"):
        await on_error(None, SimpleNamespace(error=ValueError("bug")))
    assert caplog.records[0].levelname == "ERROR" and caplog.records[0].exc_info


def test_application_registers_the_guided_watch_flow():
    from telegram.ext import ConversationHandler

    app = build_application(Config(telegram_bot_token="123:abc", db_path=":memory:"))
    assert any(isinstance(h, ConversationHandler) for h in app.handlers[0])
