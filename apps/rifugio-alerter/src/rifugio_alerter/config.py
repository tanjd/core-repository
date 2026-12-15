"""Configuration from environment."""

import os
from dataclasses import dataclass, field

from telegram_bot_shared.env import parse_admin_chat_ids, require_bot_token, select_bot_token


def _env(name: str, default: str) -> str:
    """Env var, treating unset *and blank* as missing.

    Compose's `${VAR}` expands to "" when VAR is undefined, which would otherwise turn
    `DB_PATH` into an empty (throwaway) database and crash `int("")` for the numeric settings.
    """
    return (os.getenv(name) or "").strip() or default


@dataclass
class Config:
    """Bot configuration."""

    telegram_bot_token: str = ""
    health_check_port: int = 8080
    admin_chat_ids: list[str] = field(default_factory=list)
    db_path: str = "data/rifugio_alerter.db"
    check_interval_minutes: int = 15
    selftest_interval_minutes: int = 60
    manual_check_cooldown_seconds: int = 60
    max_watches_per_chat: int = 20

    @classmethod
    def from_env(cls) -> Config:
        """Load config from environment variables."""
        return cls(
            telegram_bot_token=select_bot_token(),
            health_check_port=int(_env("HEALTH_CHECK_PORT", "8080")),
            admin_chat_ids=parse_admin_chat_ids(),
            db_path=_env("DB_PATH", "data/rifugio_alerter.db"),
            check_interval_minutes=int(_env("CHECK_INTERVAL_MINUTES", "15")),
            selftest_interval_minutes=int(_env("SELFTEST_INTERVAL_MINUTES", "60")),
            manual_check_cooldown_seconds=int(_env("MANUAL_CHECK_COOLDOWN_SECONDS", "60")),
            max_watches_per_chat=int(_env("MAX_WATCHES_PER_CHAT", "20")),
        )

    def validate(self) -> None:
        """Validate configuration on startup."""
        require_bot_token(self.telegram_bot_token)
        if self.check_interval_minutes < 1:
            raise ValueError("CHECK_INTERVAL_MINUTES must be >= 1")
        if self.selftest_interval_minutes < 1:
            raise ValueError("SELFTEST_INTERVAL_MINUTES must be >= 1")
        if self.manual_check_cooldown_seconds < 0 or self.max_watches_per_chat < 1:
            raise ValueError(
                "MANUAL_CHECK_COOLDOWN_SECONDS must be >= 0, MAX_WATCHES_PER_CHAT >= 1"
            )
