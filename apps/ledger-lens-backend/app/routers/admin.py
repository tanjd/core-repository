"""Maintenance endpoints: DB backup download and re-ingest from the CSVs on disk."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from starlette.background import BackgroundTask

import app.config as config
import app.database as database
from app.services.admin import reingest_all, snapshot_database

router = APIRouter(prefix="/admin")


class ReingestResponse(BaseModel):
    processed: list[str]
    failed: dict[str, str]


@router.get("/backup")
def download_backup() -> FileResponse:
    """Download a consistent snapshot of the SQLite database."""
    try:
        snapshot = snapshot_database(database.engine)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    return FileResponse(
        snapshot,
        media_type="application/vnd.sqlite3",
        filename=f"ledger-lens-{stamp}.db",
        background=BackgroundTask(Path(snapshot).unlink, missing_ok=True),
    )


@router.post("/reingest", response_model=ReingestResponse)
def reingest() -> ReingestResponse:
    """Re-parse every CSV in the data directory and replace its records."""
    result = reingest_all(config.settings.data_dir, database.engine)
    return ReingestResponse(processed=result.processed, failed=result.failed)
