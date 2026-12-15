"""Entry point for running as python -m rifugio_alerter."""

import logging
import os
import sys

from dotenv import load_dotenv
from telegram_bot_shared.health import start_health_server
from telegram_bot_shared.logging_setup import configure_logging

from rifugio_alerter.bot import build_application
from rifugio_alerter.config import Config

configure_logging(quiet_loggers=["httpx", "httpcore", "apscheduler"])
logger = logging.getLogger(__name__)


def main() -> None:
    load_dotenv()
    config = Config.from_env()

    try:
        config.validate()
    except ValueError as e:
        logger.error("Configuration validation failed: %s", e)
        sys.exit(1)

    start_health_server(config.health_check_port)

    app = build_application(config)
    logger.info(
        "Starting rifugio-alerter: env=%s interval=%dm selftest=%dm db=%s admins=%s health_port=%d",
        os.getenv("ENV", "prd"),
        config.check_interval_minutes,
        config.selftest_interval_minutes,
        config.db_path,
        len(config.admin_chat_ids) or "none (bot is open to anyone!)",
        config.health_check_port,
    )
    app.run_polling(drop_pending_updates=True)


if __name__ == "__main__":
    main()
