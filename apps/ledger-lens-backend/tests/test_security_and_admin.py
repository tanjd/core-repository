"""API-token gate and maintenance endpoints."""

from __future__ import annotations

import shutil
import sqlite3
from pathlib import Path

import app.config as config
import pytest
from fastapi.testclient import TestClient

FIXTURES = Path(__file__).parent / "fixtures"


def test_api_is_open_when_no_token_configured(client: TestClient):
    assert client.get("/api/years").status_code == 200


def test_token_gates_api_but_not_health_or_version(client: TestClient, monkeypatch):
    monkeypatch.setattr(config.settings, "api_token", "s3cret")
    assert client.get("/api/years").status_code == 401
    assert client.get("/api/years", headers={"Authorization": "Bearer nope"}).status_code == 401
    assert client.get("/api/years", headers={"Authorization": "Basic s3cret"}).status_code == 401
    assert client.get("/api/years", headers={"Authorization": "Bearer s3cret"}).status_code == 200
    assert client.get("/health").status_code == 200
    assert client.get("/api/version").status_code == 200


def test_token_also_gates_uploads_and_admin(client: TestClient, monkeypatch):
    monkeypatch.setattr(config.settings, "api_token", "s3cret")
    f = ("U1_2025_2025.csv", b"x", "text/csv")
    assert client.post("/api/upload", files={"file": f}).status_code == 401
    assert client.post("/api/admin/reingest").status_code == 401
    assert client.get("/api/admin/backup").status_code == 401


def test_backup_is_a_readable_sqlite_copy(client: TestClient, tmp_path: Path):
    name = "U0000001_2024_2024.csv"
    with (FIXTURES / name).open("rb") as f:
        client.post("/api/upload", files={"file": (name, f, "text/csv")})
    res = client.get("/api/admin/backup")
    assert res.status_code == 200
    assert "attachment" in res.headers["content-disposition"]
    copy = tmp_path / "copy.db"
    copy.write_bytes(res.content)
    with sqlite3.connect(copy) as conn:
        assert conn.execute("select count(*) from statement").fetchone()[0] == 1


def test_reingest_rebuilds_from_csvs_on_disk(client: TestClient, monkeypatch, tmp_path: Path):
    data_dir = tmp_path / "reingest-data"
    (data_dir / "ibkr").mkdir(parents=True)
    shutil.copy(FIXTURES / "U0000001_2024_2024.csv", data_dir / "ibkr")
    (data_dir / "ibkr" / "U0000002_2025_2025.csv").write_text("not a statement\n")
    monkeypatch.setattr(config.settings, "data_dir", str(data_dir))

    body = client.post("/api/admin/reingest").json()
    assert body["processed"] == ["U0000001_2024_2024.csv"]
    assert list(body["failed"]) == ["U0000002_2025_2025.csv"]
    assert client.get("/api/years").json() == [2024]
    # Running it again must not duplicate anything.
    client.post("/api/admin/reingest")
    assert len(client.get("/api/trades", params={"year": 2024}).json()["trades"]) == 2


@pytest.mark.parametrize("path", ["/api/realized", "/api/withholding"])
def test_reports_return_empty_not_error_with_no_data(client: TestClient, path: str):
    assert client.get(path).status_code == 200
