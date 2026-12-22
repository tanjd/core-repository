"""Maintenance operations: consistent DB snapshot and re-ingest of every CSV on disk."""

from __future__ import annotations

import logging
import sqlite3
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

from sqlalchemy import Engine
from sqlmodel import Session

from app.services.ingestor import INGEST_LOCK, file_digest, ingest_file, write_upload_log

logger = logging.getLogger(__name__)


def snapshot_database(engine: Engine) -> Path:
    """Copy the live SQLite DB to a temp file with SQLite's online-backup API.

    Unlike copying the file, this is consistent while the watcher is writing.  The caller owns
    (and must delete) the returned file.
    """
    db_path = engine.url.database
    if not db_path or db_path == ":memory:":
        raise ValueError("Backup needs a file-backed SQLite database")
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tmp:
        dest_path = Path(tmp.name)
    src = sqlite3.connect(db_path)
    dst = sqlite3.connect(dest_path)
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()
    return dest_path


@dataclass
class ReingestResult:
    processed: list[str] = field(default_factory=list)
    failed: dict[str, str] = field(default_factory=dict)


def reingest_all(data_dir: str, engine: Engine) -> ReingestResult:
    """Re-run ingestion for every CSV under *data_dir*.

    Non-destructive: ingestion already replaces records per (account, year), so nothing is
    wiped up front and a file that fails to parse leaves its previous rows untouched.  Use it
    after a parser fix to rebuild derived rows from the source CSVs, which stay the source of
    truth.
    """
    result = ReingestResult()
    for csv_file in sorted(Path(data_dir).glob("**/*.csv")):
        try:
            with INGEST_LOCK:
                digest = file_digest(csv_file)
                with Session(engine) as session:
                    statement, counts = ingest_file(csv_file, session)
                    write_upload_log(
                        session,
                        filename=csv_file.name,
                        broker=statement.broker,
                        account_id=statement.account_id,
                        account_name=statement.account_name,
                        year=statement.year,
                        period_end=statement.period_end,
                        nav_current=statement.nav_current,
                        twr_pct=statement.twr_pct,
                        position_count=counts.position_count,
                        trade_count=counts.trade_count,
                        deposit_count=counts.deposit_count,
                        dividend_count=counts.dividend_count,
                        source="reingest",
                        status="success",
                        file_hash=digest,
                    )
                result.processed.append(csv_file.name)
        except Exception as exc:
            logger.exception("Re-ingest failed for %s", csv_file)
            result.failed[csv_file.name] = str(exc)
    return result
