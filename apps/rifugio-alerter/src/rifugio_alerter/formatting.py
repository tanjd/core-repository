"""Message text for the bot (Telegram HTML parse mode). Pure functions, no Telegram imports."""

from datetime import UTC, date, datetime
from html import escape
from itertools import groupby

from rifugio_alerter.database import Health, Watch

ICONS = {True: "\U0001f7e2", False: "\U0001f534", None: "\u26aa"}  # green / red / white circle
STATUS_TEXT = {True: "open", False: "full", None: "not checked yet"}
_PREFIXES = ("Albergo Rifugio ", "Rifugio ")


def fmt_night(night: date) -> str:
    """`Wed 23 Jun 2027`."""
    return f"{night:%a} {night.day} {night:%b %Y}"


def fmt_night_short(night: date) -> str:
    """`23 Jun` (for button labels)."""
    return f"{night.day} {night:%b}"


def short_name(hut: str) -> str:
    for prefix in _PREFIXES:
        if hut.startswith(prefix):
            return hut.removeprefix(prefix)
    return hut


def ago(iso: str | None, now: datetime) -> str:
    if not iso:
        return ""
    seconds = int((now - datetime.fromisoformat(iso)).total_seconds())
    if seconds < 60:
        return "just now"
    if seconds < 3600:
        return f"{seconds // 60}m ago"
    if seconds < 86400:
        return f"{seconds // 3600}h ago"
    return f"{seconds // 86400}d ago"


def _line(w: Watch, now: datetime) -> str:
    name = f'<a href="{escape(w.url, quote=True)}">{escape(short_name(w.hut))}</a>'
    parts = [f"{ICONS[w.last_status]} {name}", STATUS_TEXT[w.last_status]]
    parts.append(f"\U0001f465 {w.party_size}")
    if w.last_checked:
        parts.append(ago(w.last_checked, now))
    if w.consecutive_failures:
        parts.append(f"\u26a0\ufe0f check failing ({w.consecutive_failures}\u00d7)")
    parts.append(f"#{w.id}")
    return " \u00b7 ".join(parts)


def format_list(watches: list[Watch], now: datetime | None = None) -> str:
    """Watches grouped by night, soonest first."""
    if not watches:
        return "No watches yet. Try /watch lagazuoi 2027-06-23 2"
    now = now or datetime.now(UTC)
    blocks = []
    for night, group in groupby(sorted(watches, key=lambda w: (w.night, w.hut)), lambda w: w.night):
        lines = "\n".join(_line(w, now) for w in group)
        blocks.append(f"\U0001f4c5 <b>{fmt_night(night)}</b>\n{lines}")
    return "\n\n".join(blocks)


_ADDED_NOTE = {
    True: "\U0001f7e2 Space available right now!",
    False: "\U0001f534 Full right now \u2014 I'll message you if it opens.",
    None: "\u26aa Couldn't check just now \u2014 I'll retry shortly.",
}


def format_watch_added(
    watch_id: int, hut: str, night: date, party_size: int, status: bool | None = None
) -> str:
    return (
        f"\u2705 Watching <b>{escape(short_name(hut))}</b>\n"
        f"\U0001f4c5 {fmt_night(night)} \u00b7 \U0001f465 {party_size} \u00b7 #{watch_id}\n"
        f"{_ADDED_NOTE[status]}"
    )


def format_alert(watch: Watch, detail: str = "") -> str:
    text = (
        f"\U0001f7e2 <b>{escape(watch.hut)}</b> has space!\n"
        f"\U0001f4c5 {fmt_night(watch.night)} \u00b7 \U0001f465 {watch.party_size}"
    )
    return f"{text}\n<i>{escape(detail)}</i>" if detail else text


def format_broken(watch: Watch, detail: str) -> str:
    return (
        f"\u26a0\ufe0f Checks for <b>{escape(watch.hut)}</b> ({fmt_night(watch.night)}) "
        f"keep failing.\n<i>{escape(detail)}</i>\nDon't assume it's still full."
    )


def format_health(rows: list[tuple[list[str], Health | None]], now: datetime | None = None) -> str:
    """One line per hut site: did its last self-test pass?"""
    if not rows:
        return "No watches yet, so there's nothing to test."
    now = now or datetime.now(UTC)
    lines = ["\U0001fa7a <b>Scraper health</b>"]
    for names, h in rows:
        label = f"<b>{escape(', '.join(names))}</b>"
        if h is None:
            lines.append(f"\u26aa {label} \u00b7 not tested yet")
        elif h.ok:
            lines.append(f"\u2705 {label} \u00b7 ok \u00b7 {ago(h.checked_at, now)}")
        else:
            since = f" \u00b7 last ok {ago(h.last_ok_at, now)}" if h.last_ok_at else ""
            lines.append(
                f"\u274c {label} \u00b7 failing ({h.consecutive_failures}\u00d7){since}\n"
                f"    <i>{escape(h.detail)}</i>"
            )
    return "\n".join(lines)


def format_selftest_broken(names: list[str], detail: str) -> str:
    return (
        f"\U0001f6a8 <b>Scraper broken: {escape(', '.join(names))}</b>\n"
        f"The site no longer looks the way the checker expects, so I can't tell you when "
        f"it opens. Don't assume it's still full - check it by hand.\n<i>{escape(detail)}</i>"
    )


def format_selftest_recovered(names: list[str]) -> str:
    return f"\u2705 Scraper recovered: <b>{escape(', '.join(names))}</b> is being checked again."
