import pytest

from rifugio_alerter.config import Config


def test_from_env_reads_token_via_shared_helper(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("BOT_TOKEN", "prod-token")
    monkeypatch.delenv("ENV", raising=False)

    config = Config.from_env()

    assert config.telegram_bot_token == "prod-token"


def test_validate_raises_without_token() -> None:
    config = Config(telegram_bot_token="")

    with pytest.raises(ValueError, match="Bot token not configured"):
        config.validate()


def test_presets_reference_registered_providers() -> None:
    from rifugio_alerter.presets import PRESETS
    from rifugio_alerter.providers import get_provider

    for hut in PRESETS.values():
        get_provider(hut.provider)  # raises on unknown adapter / bad spec


def test_blank_env_values_fall_back_to_defaults(monkeypatch: pytest.MonkeyPatch) -> None:
    """Compose expands an undefined ${VAR} to "" - that must not become an empty DB path
    (a throwaway database) or crash int("")."""
    monkeypatch.setenv("BOT_TOKEN", "t")
    for name in (
        "DB_PATH",
        "HEALTH_CHECK_PORT",
        "CHECK_INTERVAL_MINUTES",
        "SELFTEST_INTERVAL_MINUTES",
        "MANUAL_CHECK_COOLDOWN_SECONDS",
        "MAX_WATCHES_PER_CHAT",
    ):
        monkeypatch.setenv(name, "  ")
    config = Config.from_env()
    assert config.db_path == "data/rifugio_alerter.db"
    assert (config.health_check_port, config.check_interval_minutes) == (8080, 15)
    assert (config.selftest_interval_minutes, config.max_watches_per_chat) == (60, 20)
    config.validate()


def test_env_values_are_used_when_set(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("BOT_TOKEN", "t")
    monkeypatch.setenv("DB_PATH", "/data/x.db")
    monkeypatch.setenv("CHECK_INTERVAL_MINUTES", "5")
    config = Config.from_env()
    assert (config.db_path, config.check_interval_minutes) == ("/data/x.db", 5)
