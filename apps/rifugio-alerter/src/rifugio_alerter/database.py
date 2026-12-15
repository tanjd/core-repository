"""SQLite storage for watches."""

import sqlite3
from dataclasses import dataclass
from datetime import date
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS watches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id TEXT NOT NULL,
    hut TEXT NOT NULL,
    night TEXT NOT NULL,
    party_size INTEGER NOT NULL DEFAULT 1,
    provider TEXT NOT NULL,
    url TEXT NOT NULL,
    last_status INTEGER,            -- 1 available, 0 full, NULL unknown/never checked
    last_checked TEXT,
    consecutive_failures INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS provider_health (
    key TEXT PRIMARY KEY,
    ok INTEGER NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    checked_at TEXT NOT NULL,
    last_ok_at TEXT,
    consecutive_failures INTEGER NOT NULL DEFAULT 0,
    alerted INTEGER NOT NULL DEFAULT 0
);
"""


@dataclass
class Health:
    """Latest self-test result for one adapter + site."""

    key: str
    ok: bool
    detail: str
    checked_at: str
    last_ok_at: str | None
    consecutive_failures: int
    alerted: bool


@dataclass
class Watch:
    id: int
    chat_id: str
    hut: str
    night: date
    party_size: int
    provider: str
    url: str
    last_status: bool | None
    last_checked: str | None
    consecutive_failures: int


def _row(r: sqlite3.Row) -> Watch:
    return Watch(
        id=r["id"],
        chat_id=r["chat_id"],
        hut=r["hut"],
        night=date.fromisoformat(r["night"]),
        party_size=r["party_size"],
        provider=r["provider"],
        url=r["url"],
        last_status=None if r["last_status"] is None else bool(r["last_status"]),
        last_checked=r["last_checked"],
        consecutive_failures=r["consecutive_failures"],
    )


class Database:
    def __init__(self, path: str | Path = ":memory:") -> None:
        self._conn = sqlite3.connect(str(path))
        self._conn.row_factory = sqlite3.Row
        self._conn.executescript(SCHEMA)

    def add_watch(
        self, chat_id: str, hut: str, night: date, party_size: int, provider: str, url: str
    ) -> int:
        cur = self._conn.execute(
            "INSERT INTO watches (chat_id, hut, night, party_size, provider, url)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (chat_id, hut, night.isoformat(), party_size, provider, url),
        )
        self._conn.commit()
        assert cur.lastrowid is not None
        return cur.lastrowid

    def remove_watch(self, watch_id: int, chat_id: str) -> bool:
        cur = self._conn.execute(
            "DELETE FROM watches WHERE id = ? AND chat_id = ?", (watch_id, chat_id)
        )
        self._conn.commit()
        return cur.rowcount > 0

    def get_watch(self, watch_id: int) -> Watch | None:
        row = self._conn.execute("SELECT * FROM watches WHERE id = ?", (watch_id,)).fetchone()
        return _row(row) if row else None

    def list_watches(self, chat_id: str | None = None) -> list[Watch]:
        if chat_id is None:
            rows = self._conn.execute("SELECT * FROM watches ORDER BY night, hut")
        else:
            rows = self._conn.execute(
                "SELECT * FROM watches WHERE chat_id = ? ORDER BY night, hut", (chat_id,)
            )
        return [_row(r) for r in rows]

    def record_check(
        self, watch_id: int, status: bool | None, checked_at: str, failures: int
    ) -> None:
        """Persist a check. Unknown (None) keeps the previous known status."""
        if status is None:
            self._conn.execute(
                "UPDATE watches SET last_checked = ?, consecutive_failures = ? WHERE id = ?",
                (checked_at, failures, watch_id),
            )
        else:
            self._conn.execute(
                "UPDATE watches SET last_status = ?, last_checked = ?, consecutive_failures = ?"
                " WHERE id = ?",
                (int(status), checked_at, failures, watch_id),
            )
        self._conn.commit()

    def reset_status(self, watch_id: int) -> None:
        """Forget the last known status so the next check re-alerts (used when sending failed)."""
        self._conn.execute("UPDATE watches SET last_status = NULL WHERE id = ?", (watch_id,))
        self._conn.commit()

    def get_health(self, key: str) -> Health | None:
        r = self._conn.execute("SELECT * FROM provider_health WHERE key = ?", (key,)).fetchone()
        if r is None:
            return None
        return Health(
            key=r["key"],
            ok=bool(r["ok"]),
            detail=r["detail"],
            checked_at=r["checked_at"],
            last_ok_at=r["last_ok_at"],
            consecutive_failures=r["consecutive_failures"],
            alerted=bool(r["alerted"]),
        )

    def record_health(self, key: str, ok: bool, detail: str, now: str, alerted: bool) -> None:
        prev = self.get_health(key)
        failures = 0 if ok else (prev.consecutive_failures if prev else 0) + 1
        last_ok = now if ok else (prev.last_ok_at if prev else None)
        self._conn.execute(
            "INSERT INTO provider_health (key, ok, detail, checked_at, last_ok_at,"
            " consecutive_failures, alerted) VALUES (?, ?, ?, ?, ?, ?, ?)"
            " ON CONFLICT(key) DO UPDATE SET ok=excluded.ok, detail=excluded.detail,"
            " checked_at=excluded.checked_at, last_ok_at=excluded.last_ok_at,"
            " consecutive_failures=excluded.consecutive_failures, alerted=excluded.alerted",
            (key, int(ok), detail, now, last_ok, failures, int(alerted)),
        )
        self._conn.commit()

    def set_health_alerted(self, key: str, alerted: bool) -> None:
        self._conn.execute(
            "UPDATE provider_health SET alerted = ? WHERE key = ?", (int(alerted), key)
        )
        self._conn.commit()
