"""Rate limiting, per-chat scoping, watch cap, and what a non-admin can see."""

from datetime import UTC, date, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from telegram import BotCommandScopeChat
from telegram.ext import ConversationHandler

from rifugio_alerter import bot
from rifugio_alerter.config import Config
from rifugio_alerter.presets import Hut
from rifugio_alerter.providers import Availability
from rifugio_alerter.providers import base as pbase
from rifugio_alerter.ratelimit import Cooldown
from tests.test_wizard import make_ctx, make_update

NIGHT = date(2027, 6, 23)


class Clock:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


class Counting:
    calls = 0

    async def check(self, url, night, party_size):
        type(self).calls += 1
        return Availability(False)


@pytest.fixture(autouse=True)
def provider(monkeypatch):
    Counting.calls = 0
    monkeypatch.setitem(pbase._REGISTRY, "scripted", lambda: Counting())
    monkeypatch.setattr(
        bot, "PRESETS", {"test": Hut("Rifugio Test", "scripted", "https://x.test/")}
    )


def ctx_with_cooldown(clock=None, **config):
    ctx = make_ctx()
    ctx.bot_data["config"] = Config(**config)
    ctx.bot_data["cooldown"] = Cooldown(60, clock or Clock())
    return ctx


def add(ctx, chat="1", night=NIGHT):
    return ctx.bot_data["db"].add_watch(
        chat, "Rifugio Test", night, 2, "scripted", "https://x.test/"
    )


def test_cooldown_allows_once_per_window_per_key():
    clock = Clock()
    cd = Cooldown(60, clock)
    assert cd.try_acquire(("check", "1")) == 0.0
    clock.t += 20
    assert cd.try_acquire(("check", "1")) == pytest.approx(40)
    assert cd.try_acquire(("check", "2")) == 0.0  # other chat unaffected
    assert cd.try_acquire(("selftest", "1")) == 0.0  # other kind unaffected
    clock.t += 41
    assert cd.try_acquire(("check", "1")) == 0.0


async def test_check_command_is_throttled_and_only_hits_the_callers_watches():
    ctx = ctx_with_cooldown()
    add(ctx, chat="1")
    add(ctx, chat="2")
    first = make_update(text="/check", chat_id=1)
    await bot.cmd_check(first, ctx)
    assert Counting.calls == 1  # chat 2's watch was not checked

    second = make_update(text="/check", chat_id=1)
    await bot.cmd_check(second, ctx)
    assert Counting.calls == 1  # throttled: no site hit
    assert "60s" in second.message.reply_text.call_args_list[0].args[0]
    assert "⏳" in second.message.reply_text.call_args_list[0].args[0]
    assert second.message.reply_text.call_count == 2  # notice + the (cached) list

    other = make_update(text="/check", chat_id=2)
    await bot.cmd_check(other, ctx)
    assert Counting.calls == 2  # a different chat has its own allowance


async def test_manual_check_reuses_fresh_results_but_rechecks_stale_ones():
    clock = Clock()
    ctx = ctx_with_cooldown(clock)
    fresh, stale = add(ctx), add(ctx, night=date(2027, 6, 24))
    db = ctx.bot_data["db"]
    now = datetime.now(UTC)
    db.record_check(fresh, False, (now - timedelta(seconds=10)).isoformat(), 0)
    db.record_check(stale, False, (now - timedelta(minutes=10)).isoformat(), 0)
    await bot.cmd_check(make_update(text="/check", chat_id=1), ctx)
    assert Counting.calls == 1  # only the stale one


async def test_check_button_is_throttled_without_editing_the_message():
    ctx = ctx_with_cooldown()
    add(ctx)
    ok = make_update(data="check")
    await bot.on_button(ok, ctx)
    ok.callback_query.edit_message_text.assert_awaited()
    again = make_update(data="check")
    await bot.on_button(again, ctx)
    assert "⏳" in again.callback_query.answer.call_args.args[0]
    again.callback_query.edit_message_text.assert_not_awaited()
    assert Counting.calls == 1


async def test_selftest_button_has_its_own_cooldown(monkeypatch):
    ctx = ctx_with_cooldown()
    add(ctx)
    await bot.on_button(make_update(data="check"), ctx)  # uses the "check" allowance
    ran = make_update(data="selftest")
    await bot.on_button(ran, ctx)
    ran.callback_query.edit_message_text.assert_awaited()  # not blocked by the check cooldown
    again = make_update(data="selftest")
    await bot.on_button(again, ctx)
    assert "⏳" in again.callback_query.answer.call_args.args[0]


async def test_watch_cap_blocks_quick_add_and_wizard():
    ctx = ctx_with_cooldown(max_watches_per_chat=1)
    ctx.args = ["test", "2027-06-23", "2"]
    await bot.cmd_watch(make_update(text="/watch"), ctx)
    await bot.cmd_watch(make_update(text="/watch"), ctx)
    assert len(ctx.bot_data["db"].list_watches("1")) == 1
    assert "limit of 1" in ctx.bot.sent[-1]["text"]
    ctx.args = []
    assert await bot.wizard_start(make_update(text="/watch"), ctx) == ConversationHandler.END
    assert "limit of 1" in ctx.bot.sent[-1]["text"]
    # the cap is per chat
    ctx.args = ["test", "2027-06-23", "2"]
    await bot.cmd_watch(make_update(text="/watch", chat_id=2), ctx)
    assert len(ctx.bot_data["db"].list_watches("2")) == 1


async def test_start_for_non_admin_is_private_and_shows_their_chat_id():
    ctx = ctx_with_cooldown()
    ctx.bot_data["config"] = Config(admin_chat_ids=["999"])
    stranger = make_update(text="/start", chat_id=42)
    await bot.cmd_start(stranger, ctx)
    text = stranger.message.reply_text.call_args.args[0]
    assert "private bot" in text and "42" in text
    assert "reply_markup" not in stranger.message.reply_text.call_args.kwargs  # no Add button

    owner = make_update(text="/start", chat_id=999)
    await bot.cmd_start(owner, ctx)
    assert "reply_markup" in owner.message.reply_text.call_args.kwargs


async def test_strangers_commands_and_buttons_do_nothing():
    ctx = ctx_with_cooldown()
    ctx.bot_data["config"] = Config(admin_chat_ids=["999"])
    ctx.args = ["test", "2027-06-23", "2"]
    for handler, upd in [
        (bot.cmd_watch, make_update(text="/watch", chat_id=42)),
        (bot.cmd_list, make_update(text="/list", chat_id=42)),
        (bot.cmd_check, make_update(text="/check", chat_id=42)),
        (bot.cmd_health, make_update(text="/health", chat_id=42)),
        (bot.cmd_unwatch, make_update(text="/unwatch", chat_id=42)),
        (bot.on_button, make_update(data="check", chat_id=42)),
        (bot.on_button, make_update(data="rmlist", chat_id=42)),
        (bot.wizard_start, make_update(data="add", chat_id=42)),
    ]:
        await handler(upd, ctx)
    assert ctx.bot_data["db"].list_watches() == [] and ctx.bot.sent == [] and Counting.calls == 0


async def test_menu_is_scoped_to_admins():
    app = SimpleNamespace(
        bot=SimpleNamespace(set_my_commands=AsyncMock()),
        bot_data={"config": Config(admin_chat_ids=["5", "oops"])},
    )
    await bot._post_init(app)
    calls = app.bot.set_my_commands.call_args_list
    assert [c.args[0][0].command for c in calls[:1]] == ["start"] and len(calls[0].args[0]) == 1
    assert calls[1].kwargs["scope"] == BotCommandScopeChat(5) and len(calls[1].args[0]) > 1
    assert len(calls) == 2  # "oops" isn't a chat id: logged and skipped

    open_app = SimpleNamespace(
        bot=SimpleNamespace(set_my_commands=AsyncMock()), bot_data={"config": Config()}
    )
    await bot._post_init(open_app)
    open_app.bot.set_my_commands.assert_awaited_once()
