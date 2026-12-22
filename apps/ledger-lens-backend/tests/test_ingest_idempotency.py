"""An uploaded file must not be ingested (or logged) a second time by the watcher / startup scan."""

from __future__ import annotations

from pathlib import Path

import app.database as database
import app.routers.upload as upload_router
import app.services.watcher as watcher
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

FIXTURES = Path(__file__).parent / "fixtures"
NAME = "U0000001_2024_2024.csv"


@pytest.fixture
def uploaded(client: TestClient, monkeypatch, tmp_path: Path) -> tuple[TestClient, Path]:
    # Routers/watcher bind settings and engine at first import; point them at this test's.
    data_dir = tmp_path / "idem-data"
    monkeypatch.setattr(upload_router.settings, "data_dir", str(data_dir))
    monkeypatch.setattr(watcher, "engine", database.engine)
    with (FIXTURES / NAME).open("rb") as f:
        assert client.post("/api/upload", files={"file": (NAME, f, "text/csv")}).status_code == 200
    return client, data_dir / "ibkr" / NAME


def _history(client: TestClient) -> list[dict]:
    return client.get("/api/upload-history").json()


def test_upload_logs_the_file_hash(uploaded):
    client, _ = uploaded
    (row,) = _history(client)
    assert row["source"] == "upload"


def test_watcher_skips_the_file_an_upload_just_saved(uploaded):
    client, saved = uploaded
    watcher._CsvHandler()._try_ingest(str(saved))
    assert [r["source"] for r in _history(client)] == ["upload"]  # no second ingest, no second log


def test_watcher_ingests_when_the_file_content_changes(uploaded):
    client, saved = uploaded
    saved.write_text(saved.read_text() + "\n")
    watcher._CsvHandler()._try_ingest(str(saved))
    assert sorted(r["source"] for r in _history(client)) == ["upload", "watcher"]


def test_watcher_ignores_a_vanished_file(uploaded):
    client, saved = uploaded
    saved.unlink()
    watcher._CsvHandler()._try_ingest(str(saved))
    assert len(_history(client)) == 1


def test_startup_scan_skips_unchanged_files(uploaded):
    client, saved = uploaded
    watcher.ingest_existing(str(saved.parent.parent))
    assert len(_history(client)) == 1


def test_startup_scan_skips_legacy_rows_without_a_hash(uploaded):
    client, saved = uploaded
    with database.engine.begin() as conn:
        conn.execute(text("UPDATE upload_log SET file_hash = NULL"))
    watcher.ingest_existing(str(saved.parent.parent))
    assert len(_history(client)) == 1  # old logs match by filename, as before


def test_watcher_reingests_legacy_row_on_change_event(uploaded):
    client, saved = uploaded
    with database.engine.begin() as conn:
        conn.execute(text("UPDATE upload_log SET file_hash = NULL"))
    watcher._CsvHandler()._try_ingest(str(saved))
    assert len(_history(client)) == 2  # a change event on an unhashed file is treated as an edit


def test_reuploading_identical_bytes_stays_idempotent_in_the_data(uploaded):
    client, _ = uploaded
    with (FIXTURES / NAME).open("rb") as f:
        client.post("/api/upload", files={"file": (NAME, f, "text/csv")})
    assert len(client.get("/api/trades", params={"year": 2024}).json()["trades"]) == 2
