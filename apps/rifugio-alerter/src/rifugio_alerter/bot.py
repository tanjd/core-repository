"""Telegram bot handlers and the scheduled availability job."""

import logging
import math
import time
import warnings
from datetime import UTC, date, datetime
from pathlib import Path

from telegram import (
    BotCommand,
    BotCommandScopeChat,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    LinkPreviewOptions,
    Update,
)
from telegram.constants import ParseMode
from telegram.error import BadRequest, NetworkError, TelegramError
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    ConversationHandler,
    MessageHandler,
    filters,
)
from telegram.warnings import PTBUserWarning
from telegram_bot_shared.env import is_admin

from rifugio_alerter.checker import Event, run_check
from rifugio_alerter.config import Config
from rifugio_alerter.database import Database, Watch
from rifugio_alerter.formatting import (
    fmt_night_short,
    format_alert,
    format_broken,
    format_health,
    format_list,
    format_selftest_broken,
    format_selftest_recovered,
    format_watch_added,
    short_name,
)
from rifugio_alerter.inputs import parse_date, parse_party
from rifugio_alerter.presets import PRESETS
from rifugio_alerter.ratelimit import Cooldown
from rifugio_alerter.selftest import HealthEvent, health_key, run_selftest

logger = logging.getLogger(__name__)

USAGE_WATCH = (
    "Tap /watch to pick a hut from a list, or type it:\n"
    "/watch <hut> <YYYY-MM-DD> <party_size>\n"
    f"  huts: {', '.join(PRESETS)}\n"
    "or: /watch <provider> <YYYY-MM-DD> <party_size> <url> <hut name...>"
)


def _db(context: ContextTypes.DEFAULT_TYPE) -> Database:
    return context.bot_data["db"]


def _allowed(update: Update, context: ContextTypes.DEFAULT_TYPE) -> bool:
    config: Config = context.bot_data["config"]
    chat = update.effective_chat
    if chat and is_admin(str(chat.id), config.admin_chat_ids):
        return True
    what = update.callback_query.data if update.callback_query else None
    if update.effective_message and update.effective_message.text:
        what = update.effective_message.text[:60]
    logger.warning(
        "ignored %r from non-admin chat_id=%s user_id=%s",
        what,
        chat.id if chat else None,
        update.effective_user.id if update.effective_user else None,
    )
    return False


NO_PREVIEW = LinkPreviewOptions(is_disabled=True)
TELEGRAM_TIMEOUT = 15.0  # seconds; PTB's 5s default is tight on a flaky connection
COMMANDS = [
    BotCommand("list", "Show what I'm watching"),
    BotCommand("check", "Check every watch now"),
    BotCommand("watch", "Add a watch (pick a hut)"),
    BotCommand("health", "Check the scrapers are working"),
    BotCommand("unwatch", "Stop watching (pick from a list)"),
    BotCommand("start", "Help"),
]
CHECK_BUTTON = InlineKeyboardMarkup(
    [
        [
            InlineKeyboardButton("\U0001f504 Check now", callback_data="check"),
            InlineKeyboardButton("\u2795 Add watch", callback_data="add"),
        ],
        [InlineKeyboardButton("\U0001f5d1 Remove a watch", callback_data="rmlist")],
    ]
)
HEALTH_BUTTON = InlineKeyboardMarkup(
    [[InlineKeyboardButton("\U0001fa7a Run self-test now", callback_data="selftest")]]
)
CANCEL_ROW = [InlineKeyboardButton("\u2716 Cancel", callback_data="cancel")]
HUT, DATE, SIZE = range(3)  # conversation states for the guided /watch flow
QUICK_SIZES = (1, 2, 3, 4, 5, 6)


def _alert_keyboard(watch: Watch) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [InlineKeyboardButton("\U0001f4d6 Open booking page", url=watch.url)],
            [InlineKeyboardButton("\U0001f6d1 Stop watching", callback_data=f"unwatch:{watch.id}")],
        ]
    )


async def on_error(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Log handler/job errors. Network blips (incl. timeouts) get one line, not a traceback."""
    err = context.error
    if isinstance(err, NetworkError):  # TimedOut is a NetworkError
        logger.warning(
            "Telegram network error (%s: %s); the user can simply retry", type(err).__name__, err
        )
        return
    logger.error("Unhandled error while processing %r", update, exc_info=err)


async def _post_init(app: Application) -> None:
    """Publish the `/` menu: admins see every command, everyone else only /start."""
    config: Config = app.bot_data["config"]
    if not config.admin_chat_ids:
        await app.bot.set_my_commands(COMMANDS)
        return
    await app.bot.set_my_commands([BotCommand("start", "Help")])
    for chat_id in config.admin_chat_ids:
        try:
            await app.bot.set_my_commands(COMMANDS, scope=BotCommandScopeChat(int(chat_id)))
        except (ValueError, TelegramError) as exc:
            logger.warning("couldn't set the command menu for admin %r: %s", chat_id, exc)


async def cmd_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message:
        return
    config: Config = context.bot_data["config"]
    chat_id = update.effective_chat.id
    logger.info("/start from chat_id=%s", chat_id)
    if not is_admin(str(chat_id), config.admin_chat_ids):
        await update.message.reply_text(
            "\U0001f512 This is a private bot.\n"
            f"Your chat ID is {chat_id} - send it to the owner if you'd like access."
        )
        return
    await update.message.reply_text(
        "Rifugio Alerter - tells you when a hut night opens up.\n\n"
        + USAGE_WATCH
        + "\n\n/list, /unwatch <id>, /check",
        reply_markup=InlineKeyboardMarkup(
            [[InlineKeyboardButton("\u2795 Add a watch", callback_data="add")]]
        ),
    )


async def _at_watch_limit(context: ContextTypes.DEFAULT_TYPE, chat_id: int | str) -> bool:
    """Tell the user and return True if they already have the maximum number of watches."""
    limit = context.bot_data["config"].max_watches_per_chat
    if len(_db(context).list_watches(str(chat_id))) < limit:
        return False
    await context.bot.send_message(
        chat_id=chat_id, text=f"You're at the limit of {limit} watches. Remove one with /unwatch."
    )
    return True


async def _add_watch(
    context: ContextTypes.DEFAULT_TYPE,
    chat_id: int | str,
    title: str,
    provider: str,
    url: str,
    night: date,
    size: int,
) -> None:
    """Create a watch, check it right away (alerting if open), and confirm with its status."""
    db = _db(context)
    if await _at_watch_limit(context, chat_id):
        return
    watch_id = db.add_watch(str(chat_id), title, night, size, provider, url)
    logger.info(
        "watch #%s added: %s %s x%s [%s] chat_id=%s",
        watch_id,
        title,
        night,
        size,
        provider,
        chat_id,
    )
    watch = db.get_watch(watch_id)
    if watch:
        await check_one(context, watch)
        watch = db.get_watch(watch_id)
    await context.bot.send_message(
        chat_id=chat_id,
        text=format_watch_added(watch_id, title, night, size, watch.last_status if watch else None),
        parse_mode=ParseMode.HTML,
        link_preview_options=NO_PREVIEW,
    )


async def cmd_watch(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    """`/watch` with no arguments starts the guided flow; with arguments adds directly."""
    if not update.message or not _allowed(update, context):
        return ConversationHandler.END
    args = context.args or []
    if not args:
        return await wizard_start(update, context)
    if len(args) == 3 and args[0] in PRESETS:
        preset = PRESETS[args[0]]
        provider, night_s, size_s, url, hut = (
            preset.provider,
            args[1],
            args[2],
            preset.url,
            preset.title.split(),
        )
    elif len(args) >= 5:
        provider, night_s, size_s, url, *hut = args
    else:
        await update.message.reply_text(USAGE_WATCH)
        return ConversationHandler.END
    try:
        night = parse_date(night_s, date.today())
        size = parse_party(size_s)
    except ValueError as exc:
        await update.message.reply_text(f"{exc}\n\n{USAGE_WATCH}")
        return ConversationHandler.END
    await _add_watch(context, update.effective_chat.id, " ".join(hut), provider, url, night, size)
    return ConversationHandler.END


def _hut_keyboard() -> InlineKeyboardMarkup:
    buttons = [
        InlineKeyboardButton(short_name(h.title), callback_data=f"hut:{key}")
        for key, h in PRESETS.items()
    ]
    rows = [buttons[i : i + 2] for i in range(0, len(buttons), 2)]
    return InlineKeyboardMarkup([*rows, CANCEL_ROW])


async def wizard_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    """Step 1: choose a hut (entry from `/watch` or the Add-watch buttons)."""
    if not _allowed(update, context):
        return ConversationHandler.END
    if await _at_watch_limit(context, update.effective_chat.id):
        if update.callback_query:
            await update.callback_query.answer()
        return ConversationHandler.END
    context.user_data.clear()
    if update.callback_query:
        await update.callback_query.answer()
    await context.bot.send_message(
        chat_id=update.effective_chat.id,
        text="\U0001f3d4 Which hut do you want to watch?",
        reply_markup=_hut_keyboard(),
    )
    return HUT


async def wizard_hut(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    """Step 2: hut picked, ask for the night."""
    query = update.callback_query
    key = (query.data or "").split(":", 1)[-1]
    await query.answer()
    if key not in PRESETS:
        return HUT
    context.user_data["hut"] = key
    await query.edit_message_text(
        f"\U0001f3d4 <b>{PRESETS[key].title}</b>\n\n"
        "\U0001f4c5 Which night? Type a date, like <code>23 Jun</code> or <code>2027-06-23</code>.",
        parse_mode=ParseMode.HTML,
        reply_markup=InlineKeyboardMarkup([CANCEL_ROW]),
    )
    return DATE


async def wizard_date(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    """Step 3: night typed, ask for the party size."""
    try:
        night = parse_date(update.message.text, date.today())
    except ValueError as exc:
        await update.message.reply_text(str(exc))
        return DATE
    context.user_data["night"] = night
    sizes = [InlineKeyboardButton(str(n), callback_data=f"size:{n}") for n in QUICK_SIZES]
    await update.message.reply_text(
        "\U0001f465 How many people? Tap a number, or type one.",
        reply_markup=InlineKeyboardMarkup([sizes, CANCEL_ROW]),
    )
    return SIZE


async def _wizard_finish(update: Update, context: ContextTypes.DEFAULT_TYPE, size: int) -> int:
    hut = PRESETS[context.user_data["hut"]]
    night = context.user_data["night"]
    context.user_data.clear()
    await _add_watch(
        context, update.effective_chat.id, hut.title, hut.provider, hut.url, night, size
    )
    return ConversationHandler.END


async def wizard_size_button(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    query = update.callback_query
    await query.answer()
    await query.edit_message_reply_markup(reply_markup=None)
    return await _wizard_finish(update, context, int(query.data.split(":", 1)[1]))


async def wizard_size_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    try:
        size = parse_party(update.message.text)
    except ValueError as exc:
        await update.message.reply_text(str(exc))
        return SIZE
    return await _wizard_finish(update, context, size)


async def wizard_cancel(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    context.user_data.clear()
    if update.callback_query:
        await update.callback_query.answer()
        await update.callback_query.edit_message_text("Cancelled.")
    elif update.message:
        await update.message.reply_text("Cancelled.")
    return ConversationHandler.END


def _remove_picker(
    context: ContextTypes.DEFAULT_TYPE, chat_id: int | str
) -> tuple[str, InlineKeyboardMarkup | None]:
    """Text + one button per watch; tapping a button removes that watch."""
    watches = _db(context).list_watches(str(chat_id))
    if not watches:
        return "No watches left.", None
    rows = [
        [
            InlineKeyboardButton(
                f"\U0001f5d1 {short_name(w.hut)} \u00b7 {fmt_night_short(w.night)}"
                f" \u00b7 \U0001f465 {w.party_size}",
                callback_data=f"rm:{w.id}",
            )
        ]
        for w in watches
    ]
    rows.append([InlineKeyboardButton("\u2714 Done", callback_data="done")])
    return "\U0001f5d1 Tap a watch to stop watching it:", InlineKeyboardMarkup(rows)


async def cmd_unwatch(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """`/unwatch` with no arguments shows a picker; `/unwatch <id>` removes directly."""
    if not update.message or not _allowed(update, context):
        return
    if not context.args:
        text, markup = _remove_picker(context, update.effective_chat.id)
        await update.message.reply_text(text if markup else "No watches yet.", reply_markup=markup)
        return
    try:
        watch_id = int(context.args[0])
    except ValueError:
        await update.message.reply_text("Usage: /unwatch (pick from a list) or /unwatch <id>")
        return
    ok = _db(context).remove_watch(watch_id, str(update.effective_chat.id))
    logger.info("watch #%s %s", watch_id, "removed" if ok else "not found (nothing removed)")
    await update.message.reply_text("Removed." if ok else "No such watch.")


async def cmd_list(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or not _allowed(update, context):
        return
    await update.message.reply_text(
        format_list(_db(context).list_watches(str(update.effective_chat.id))),
        parse_mode=ParseMode.HTML,
        link_preview_options=NO_PREVIEW,
        reply_markup=CHECK_BUTTON,
    )


async def check_one(context: ContextTypes.DEFAULT_TYPE, watch: Watch) -> bool:
    """Check one watch and send the alert if it warrants one. Returns True if one was sent."""
    db = _db(context)
    outcome = await run_check(db, watch)
    if outcome.event is Event.OPENED:
        text, markup = format_alert(watch, outcome.detail), _alert_keyboard(watch)
    elif outcome.event is Event.BROKEN:
        text, markup = format_broken(watch, outcome.detail), None
    else:
        return False
    try:
        await context.bot.send_message(
            chat_id=watch.chat_id,
            text=text,
            parse_mode=ParseMode.HTML,
            link_preview_options=NO_PREVIEW,
            reply_markup=markup,
        )
    except TelegramError:
        # One failed send must not abort the round; forget the status so an OPENED alert
        # is retried on the next check instead of being lost.
        logger.exception("failed to send %s alert for #%s", outcome.event.value, watch.id)
        if outcome.event is Event.OPENED:
            db.reset_status(watch.id)
        return False
    logger.info("sent %s alert for #%s to chat_id=%s", outcome.event.value, watch.id, watch.chat_id)
    return True


async def check_all(
    context: ContextTypes.DEFAULT_TYPE, chat_id: str | None = None, min_age: float = 0
) -> None:
    """Check watches (all, or one chat's) and notify on transitions.

    `min_age`: skip watches successfully checked within that many seconds, so manual presses
    reuse a fresh result instead of hitting the hut site again.
    """
    started = time.monotonic()
    checked = alerts = 0
    now = datetime.now(UTC)
    for watch in _db(context).list_watches(chat_id):
        if watch.night < date.today():
            logger.debug("skipping #%s %s: %s is in the past", watch.id, watch.hut, watch.night)
            continue
        if (
            min_age
            and watch.last_checked
            and (now - datetime.fromisoformat(watch.last_checked)).total_seconds() < min_age
        ):
            logger.debug("skipping #%s %s: checked < %ss ago", watch.id, watch.hut, min_age)
            continue
        checked += 1
        alerts += await check_one(context, watch)
    logger.info(
        "check round done: %s checked, %s alert(s), %.1fs",
        checked,
        alerts,
        time.monotonic() - started,
    )


def _health_groups(db: Database, chat_id: str | None = None) -> dict[str, list[Watch]]:
    """Active watches grouped by the adapter+site they depend on."""
    groups: dict[str, list[Watch]] = {}
    for w in db.list_watches(chat_id):
        if w.night >= date.today():
            groups.setdefault(health_key(w.provider, w.url), []).append(w)
    return groups


_Target = tuple[str, str, set[str], set[str]]  # provider, url, hut names, chats to notify


def _watch_targets(db: Database, chat_id: str | None = None) -> dict[str, _Target]:
    """Sites behind active watches; their watchers are the ones to notify."""
    return {
        key: (
            ws[0].provider,
            ws[0].url,
            {short_name(w.hut) for w in ws},
            {w.chat_id for w in ws},
        )
        for key, ws in _health_groups(db, chat_id).items()
    }


def _selftest_targets(db: Database, admin_chat_ids: list[str]) -> dict[str, _Target]:
    """Watched sites plus every preset hut, watched or not.

    Probing unwatched presets catches a scraper that broke in the off-season before anyone
    relies on it. Admins are told about every site; nobody else hears about a hut they aren't
    watching.
    """
    targets = _watch_targets(db)
    for hut in PRESETS.values():
        key = health_key(hut.provider, hut.url)
        _, _, names, chats = targets.setdefault(key, (hut.provider, hut.url, set(), set()))
        names.add(short_name(hut.title))
        chats.update(str(c) for c in admin_chat_ids)
    return targets


async def _run_selftests(
    context: ContextTypes.DEFAULT_TYPE,
    targets: dict[str, _Target],
) -> None:
    """Self-test each target; message the chats concerned when it breaks or recovers."""
    db = _db(context)
    for key, (provider, url, hut_names, chats) in targets.items():
        result, event = await run_selftest(db, provider, url)
        if event is HealthEvent.NONE:
            continue
        names = sorted(hut_names)
        text = (
            format_selftest_broken(names, result.detail)
            if event is HealthEvent.BROKEN
            else format_selftest_recovered(names)
        )
        delivered = 0
        for chat_id in sorted(chats):
            try:
                await context.bot.send_message(
                    chat_id=chat_id, text=text, parse_mode=ParseMode.HTML
                )
                delivered += 1
            except TelegramError:
                logger.exception("failed to send %s notice to chat_id=%s", event.value, chat_id)
        if event is HealthEvent.BROKEN and chats and not delivered:
            db.set_health_alerted(key, False)  # nobody heard it; alert again on the next failure


async def selftest_all(context: ContextTypes.DEFAULT_TYPE) -> None:
    """Scheduled job: verify every watched or preset site still has the structure we expect."""
    config: Config = context.bot_data["config"]
    await _run_selftests(context, _selftest_targets(_db(context), config.admin_chat_ids))


def _health_text(context: ContextTypes.DEFAULT_TYPE, chat_id: str) -> str:
    db = _db(context)
    rows = [
        (sorted({short_name(w.hut) for w in ws}), db.get_health(key))
        for key, ws in _health_groups(db, chat_id).items()
    ]
    return format_health(rows)


async def cmd_health(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or not _allowed(update, context):
        return
    await update.message.reply_text(
        _health_text(context, str(update.effective_chat.id)),
        parse_mode=ParseMode.HTML,
        reply_markup=HEALTH_BUTTON,
    )


def _cooldown_wait(context: ContextTypes.DEFAULT_TYPE, kind: str, chat_id: int | str) -> int:
    """Seconds this chat must wait before another manual `kind`; 0 = go ahead (and starts one)."""
    return math.ceil(context.bot_data["cooldown"].try_acquire((kind, str(chat_id))))


async def cmd_check(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Check this chat's watches now, at most once per cooldown."""
    if not update.message or not _allowed(update, context):
        return
    chat_id = update.effective_chat.id
    if wait := _cooldown_wait(context, "check", chat_id):
        logger.info("manual check from chat_id=%s throttled (%ss left)", chat_id, wait)
        await update.message.reply_text(f"\u23f3 I just checked - you can check again in {wait}s.")
    else:
        await check_all(
            context,
            chat_id=str(chat_id),
            min_age=context.bot_data["config"].manual_check_cooldown_seconds,
        )
    await cmd_list(update, context)


async def on_button(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Inline buttons: `check`, `unwatch:<id>` (alert), `rmlist`/`rm:<id>`/`done` (picker)."""
    query = update.callback_query
    if not query or not query.message or not _allowed(update, context):
        return
    chat_id = str(query.message.chat.id)
    logger.info("button %r pressed in chat_id=%s", query.data, chat_id)
    if query.data == "check":
        if wait := _cooldown_wait(context, "check", chat_id):
            logger.info("check button from chat_id=%s throttled (%ss left)", chat_id, wait)
            await query.answer(f"\u23f3 Just checked - try again in {wait}s")
            return
        await query.answer("Checking...")
        await check_all(
            context,
            chat_id=chat_id,
            min_age=context.bot_data["config"].manual_check_cooldown_seconds,
        )
        try:
            await query.edit_message_text(
                format_list(_db(context).list_watches(chat_id)),
                parse_mode=ParseMode.HTML,
                link_preview_options=NO_PREVIEW,
                reply_markup=CHECK_BUTTON,
            )
        except BadRequest as exc:  # identical text, nothing to update
            if "not modified" not in str(exc).lower():
                raise
    elif query.data == "selftest":
        if wait := _cooldown_wait(context, "selftest", chat_id):
            await query.answer(f"\u23f3 Just tested - try again in {wait}s")
            return
        await query.answer("Testing...")
        await _run_selftests(context, _watch_targets(_db(context), chat_id))
        try:
            await query.edit_message_text(
                _health_text(context, chat_id),
                parse_mode=ParseMode.HTML,
                reply_markup=HEALTH_BUTTON,
            )
        except BadRequest as exc:
            if "not modified" not in str(exc).lower():
                raise
    elif query.data == "rmlist":
        await query.answer()
        text, markup = _remove_picker(context, chat_id)
        await context.bot.send_message(chat_id=chat_id, text=text, reply_markup=markup)
    elif query.data and query.data.startswith("rm:"):
        ok = _db(context).remove_watch(int(query.data.split(":", 1)[1]), chat_id)
        logger.info("watch %s via picker in chat_id=%s", "removed" if ok else "not found", chat_id)
        await query.answer("Removed." if ok else "Already removed.")
        text, markup = _remove_picker(context, chat_id)
        await query.edit_message_text(text, reply_markup=markup)
    elif query.data == "done":
        await query.answer()
        await query.edit_message_text("\U0001f44d Done.")
    elif query.data and query.data.startswith("unwatch:"):
        ok = _db(context).remove_watch(int(query.data.split(":", 1)[1]), chat_id)
        await query.answer("Stopped watching." if ok else "Already removed.")
        await query.edit_message_reply_markup(reply_markup=None)
    else:
        await query.answer()


def build_application(config: Config) -> Application:
    """Create and configure the Telegram application."""
    Path(config.db_path).parent.mkdir(parents=True, exist_ok=True)
    app = (
        Application.builder()
        .token(config.telegram_bot_token)
        .post_init(_post_init)
        .connect_timeout(TELEGRAM_TIMEOUT)
        .read_timeout(TELEGRAM_TIMEOUT)
        .write_timeout(TELEGRAM_TIMEOUT)
        .pool_timeout(TELEGRAM_TIMEOUT)
        .build()
    )
    app.add_error_handler(on_error)
    app.bot_data["config"] = config
    app.bot_data["db"] = Database(config.db_path)
    app.bot_data["cooldown"] = Cooldown(config.manual_check_cooldown_seconds)
    with warnings.catch_warnings():
        # We want one conversation per chat, not per message, so PTB's per_message note is moot.
        warnings.filterwarnings("ignore", category=PTBUserWarning)
        app.add_handler(
            ConversationHandler(
                entry_points=[
                    CommandHandler("watch", cmd_watch),
                    CallbackQueryHandler(wizard_start, pattern=r"^add$"),
                ],
                states={
                    HUT: [CallbackQueryHandler(wizard_hut, pattern=r"^hut:\w+$")],
                    DATE: [MessageHandler(filters.TEXT & ~filters.COMMAND, wizard_date)],
                    SIZE: [
                        CallbackQueryHandler(wizard_size_button, pattern=r"^size:\d+$"),
                        MessageHandler(filters.TEXT & ~filters.COMMAND, wizard_size_text),
                    ],
                },
                fallbacks=[
                    CallbackQueryHandler(wizard_cancel, pattern=r"^cancel$"),
                    CommandHandler("cancel", wizard_cancel),
                ],
                conversation_timeout=300,
            )
        )
    for name, fn in [
        ("start", cmd_start),
        ("unwatch", cmd_unwatch),
        ("list", cmd_list),
        ("check", cmd_check),
        ("health", cmd_health),
    ]:
        app.add_handler(CommandHandler(name, fn))
    app.add_handler(
        CallbackQueryHandler(
            on_button, pattern=r"^(check|selftest|unwatch:\d+|rm:\d+|rmlist|done)$"
        )
    )
    app.job_queue.run_repeating(
        selftest_all,
        interval=config.selftest_interval_minutes * 60,
        first=30,
        name="selftest_all",
    )
    app.job_queue.run_repeating(
        check_all, interval=config.check_interval_minutes * 60, first=10, name="check_all"
    )
    return app
