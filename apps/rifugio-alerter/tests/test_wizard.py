"""Drive the guided /watch flow with fake Telegram objects (no network)."""

from datetime import date
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from telegram.ext import ConversationHandler

from rifugio_alerter import bot
from rifugio_alerter.config import Config
from rifugio_alerter.database import Database
from rifugio_alerter.formatting import format_watch_added
from rifugio_alerter.presets import Hut
from rifugio_alerter.providers import Availability
from rifugio_alerter.providers import base as pbase


class FakeBot:
    def __init__(self):
        self.sent: list[dict] = []

    async def send_message(self, **kw):
        self.sent.append(kw)


class Scripted:
    def __init__(self, available):
        self.available = available

    async def check(self, url, night, party_size):
        return Availability(self.available)


def make_ctx(admins=()):
    return SimpleNamespace(
        bot_data={"db": Database(":memory:"), "config": Config(admin_chat_ids=list(admins))},
        user_data={},
        args=[],
        bot=FakeBot(),
    )


def make_update(text=None, data=None, chat_id=1):
    query = (
        SimpleNamespace(
            data=data,
            answer=AsyncMock(),
            edit_message_text=AsyncMock(),
            edit_message_reply_markup=AsyncMock(),
            message=SimpleNamespace(chat=SimpleNamespace(id=chat_id)),
        )
        if data
        else None
    )
    message = SimpleNamespace(text=text, reply_text=AsyncMock()) if text is not None else None
    return SimpleNamespace(
        message=message,
        callback_query=query,
        effective_message=message,
        effective_chat=SimpleNamespace(id=chat_id),
        effective_user=SimpleNamespace(id=chat_id),
    )


@pytest.fixture(autouse=True)
def test_hut(monkeypatch):
    monkeypatch.setattr(
        bot, "PRESETS", {"test": Hut("Rifugio Test", "scripted", "https://x.test/")}
    )
    monkeypatch.setitem(pbase._REGISTRY, "scripted", lambda: Scripted(False))


async def test_full_guided_flow_creates_watch_and_checks_immediately():
    ctx = make_ctx()
    assert await bot.wizard_start(make_update(text="/watch"), ctx) == bot.HUT
    keyboard = ctx.bot.sent[0]["reply_markup"].inline_keyboard
    assert keyboard[0][0].callback_data == "hut:test"
    assert keyboard[-1][0].callback_data == "cancel"

    assert await bot.wizard_hut(make_update(data="hut:test"), ctx) == bot.DATE
    assert ctx.user_data["hut"] == "test"

    bad = make_update(text="whenever")
    assert await bot.wizard_date(bad, ctx) == bot.DATE  # stays put and explains
    assert "couldn't read" in bad.message.reply_text.call_args.args[0]

    good = make_update(text="23 Jun")
    assert await bot.wizard_date(good, ctx) == bot.SIZE
    buttons = good.message.reply_text.call_args.kwargs["reply_markup"].inline_keyboard[0]
    assert [b.callback_data for b in buttons] == [f"size:{n}" for n in (1, 2, 3, 4, 5, 6)]

    assert await bot.wizard_size_button(make_update(data="size:2"), ctx) == ConversationHandler.END
    [w] = ctx.bot_data["db"].list_watches("1")
    assert (w.hut, w.party_size, w.provider, w.last_status) == (
        "Rifugio Test",
        2,
        "scripted",
        False,
    )
    assert (w.night.month, w.night.day) == (6, 23) and w.night >= date.today()
    assert "Full right now" in ctx.bot.sent[-1]["text"]  # first check ran immediately
    assert ctx.user_data == {}


async def test_party_size_can_be_typed():
    ctx = make_ctx()
    ctx.user_data.update(hut="test", night=date(2027, 6, 23))
    assert await bot.wizard_size_text(make_update(text="x"), ctx) == bot.SIZE
    assert await bot.wizard_size_text(make_update(text="3"), ctx) == ConversationHandler.END
    assert ctx.bot_data["db"].list_watches("1")[0].party_size == 3


async def test_cancel_clears_state():
    ctx = make_ctx()
    ctx.user_data["hut"] = "test"
    upd = make_update(data="cancel")
    assert await bot.wizard_cancel(upd, ctx) == ConversationHandler.END
    assert ctx.user_data == {}
    upd.callback_query.edit_message_text.assert_awaited_with("Cancelled.")


async def test_watch_without_args_starts_wizard_but_with_args_adds_directly():
    ctx = make_ctx()
    assert await bot.cmd_watch(make_update(text="/watch"), ctx) == bot.HUT
    ctx.args = ["test", "2027-06-23", "2"]
    assert await bot.cmd_watch(make_update(text="/watch test 2027-06-23 2"), ctx) == (
        ConversationHandler.END
    )
    assert len(ctx.bot_data["db"].list_watches()) == 1


async def test_quick_path_rejects_past_dates():
    ctx = make_ctx()
    ctx.args = ["test", "2020-01-01", "2"]
    upd = make_update(text="/watch test 2020-01-01 2")
    await bot.cmd_watch(upd, ctx)
    assert "past" in upd.message.reply_text.call_args.args[0]
    assert ctx.bot_data["db"].list_watches() == []


async def test_non_admin_cannot_start_wizard():
    ctx = make_ctx(admins=["999"])
    assert await bot.wizard_start(make_update(text="/watch", chat_id=1), ctx) == (
        ConversationHandler.END
    )
    assert ctx.bot.sent == []


async def test_open_night_alerts_then_confirms(monkeypatch):
    monkeypatch.setitem(pbase._REGISTRY, "scripted", lambda: Scripted(True))
    ctx = make_ctx()
    ctx.args = ["test", "2027-06-23", "2"]
    await bot.cmd_watch(make_update(text="/watch"), ctx)
    alert, confirmation = ctx.bot.sent
    assert "has space" in alert["text"] and "Space available right now" in confirmation["text"]


def test_confirmation_text_for_each_status():
    night = date(2027, 6, 23)
    assert "Space available" in format_watch_added(1, "Rifugio X", night, 2, True)
    assert "Full right now" in format_watch_added(1, "Rifugio X", night, 2, False)
    assert "Couldn't check" in format_watch_added(1, "Rifugio X", night, 2, None)


def _add(ctx, hut_title, night, size=2):
    return ctx.bot_data["db"].add_watch("1", hut_title, night, size, "scripted", "https://x.test/")


async def test_unwatch_without_args_shows_picker_and_buttons_remove():
    ctx = make_ctx()
    first = _add(ctx, "Rifugio Fanes", date(2027, 6, 23))
    second = _add(ctx, "Rifugio Scotoni", date(2027, 6, 22), size=3)
    upd = make_update(text="/unwatch")
    await bot.cmd_unwatch(upd, ctx)
    rows = upd.message.reply_text.call_args.kwargs["reply_markup"].inline_keyboard
    labels = [r[0].text for r in rows]
    assert labels[0] == "\U0001f5d1 Scotoni · 22 Jun · \U0001f465 3"  # soonest first
    assert [r[0].callback_data for r in rows] == [f"rm:{second}", f"rm:{first}", "done"]

    tap = make_update(data=f"rm:{second}")
    await bot.on_button(tap, ctx)
    assert [w.id for w in ctx.bot_data["db"].list_watches()] == [first]
    refreshed = tap.callback_query.edit_message_text.call_args
    assert [r[0].callback_data for r in refreshed.kwargs["reply_markup"].inline_keyboard] == [
        f"rm:{first}",
        "done",
    ]

    last = make_update(data=f"rm:{first}")
    await bot.on_button(last, ctx)
    assert ctx.bot_data["db"].list_watches() == []
    assert last.callback_query.edit_message_text.call_args.args[0] == "No watches left."


async def test_unwatch_with_id_and_empty_picker():
    ctx = make_ctx()
    empty = make_update(text="/unwatch")
    await bot.cmd_unwatch(empty, ctx)
    assert empty.message.reply_text.call_args.args[0] == "No watches yet."
    wid = _add(ctx, "Rifugio Fanes", date(2027, 6, 23))
    ctx.args = [str(wid)]
    upd = make_update(text=f"/unwatch {wid}")
    await bot.cmd_unwatch(upd, ctx)
    assert upd.message.reply_text.call_args.args[0] == "Removed."


async def test_remove_cannot_touch_another_chats_watch_and_list_button_opens_picker():
    ctx = make_ctx()
    wid = ctx.bot_data["db"].add_watch("2", "Rifugio X", date(2027, 6, 1), 2, "scripted", "u")
    await bot.on_button(make_update(data=f"rm:{wid}", chat_id=1), ctx)
    assert len(ctx.bot_data["db"].list_watches()) == 1  # chat 1 can't remove chat 2's watch
    await bot.on_button(make_update(data="rmlist", chat_id=2), ctx)
    assert ctx.bot.sent[-1]["reply_markup"].inline_keyboard[0][0].callback_data == f"rm:{wid}"
