"""Parser + ingestor tests against synthetic (fake-account) fixtures in tests/fixtures/."""

from __future__ import annotations

from pathlib import Path

import pytest
from app.parser.base import parse_ibkr_csv
from app.parser.moomoo import parse_moomoo_positions, parse_moomoo_trades
from app.parser.sections.cash import parse_deposits
from app.parser.sections.income import parse_dividends, parse_withholding_tax
from app.parser.sections.nav import parse_nav
from app.parser.sections.positions import parse_positions
from app.parser.sections.statement import parse_statement_meta
from app.parser.sections.trades import parse_trades
from fastapi.testclient import TestClient

from conftest import upload_name

FIXTURES = Path(__file__).parent / "fixtures"
IBKR_2024 = FIXTURES / "U0000001_2024_2024.csv"
IBKR_2025 = FIXTURES / "U0000001_2025_2025.csv"
MOOMOO_TRADES = FIXTURES / "moomoo-history.csv"
MOOMOO_POSITIONS = FIXTURES / "moomoo-positions.csv"


# --- IBKR section parsers -------------------------------------------------------------------


def test_ibkr_statement_meta_and_nav():
    raw = parse_ibkr_csv(IBKR_2025)
    meta = parse_statement_meta(raw)
    assert meta["account_id"] == "U0000001"
    assert meta["year"] == 2025
    assert str(meta["period_start"]) == "2025-01-01"
    assert str(meta["period_end"]) == "2025-12-31"
    nav = parse_nav(raw)
    assert nav["twr_pct"] == 12.0
    assert nav["nav_current"] == 2400.0
    assert nav["nav_cash"] == 1700.0


def test_ibkr_trades_are_signed_and_directional():
    trades = parse_trades(parse_ibkr_csv(IBKR_2025), {})
    sells = [t for t in trades if t["symbol"] == "AAA"]
    assert len(sells) == 1
    assert sells[0]["quantity"] == -6
    assert sells[0]["direction"] == "sell"
    assert sells[0]["realized_pnl"] == pytest.approx(296.8)
    assert sells[0]["codes"] == '["C"]'


def test_ibkr_positions_deposits_dividends_withholding():
    raw = parse_ibkr_csv(IBKR_2024)
    assert {p["symbol"] for p in parse_positions(raw, {})} == {"AAA", "BBB"}
    deposits = parse_deposits(raw)  # the "Total" subtotal row must not leak through
    assert [d["amount"] for d in deposits] == [1500.0]
    dividends = parse_dividends(raw)
    assert len(dividends) == 1
    assert dividends[0]["symbol"] == "AAA"
    assert dividends[0]["per_share_rate"] == 1.0
    tax = parse_withholding_tax(raw)
    assert [(t["symbol"], t["amount"]) for t in tax] == [("AAA", -3.0)]


# --- moomoo parsers -------------------------------------------------------------------------


def test_moomoo_trades_skip_cancelled_and_subrows():
    by_year = parse_moomoo_trades(MOOMOO_TRADES)
    assert list(by_year) == [2026]
    trades = by_year[2026]
    assert [(t["direction"], t["quantity"]) for t in trades] == [("buy", 5.0), ("sell", 2.0)]


def test_moomoo_proceeds_cover_the_whole_order_not_just_the_first_partial_fill():
    # The first fill row says "Fill Amount 200" but the order is 5@100 = 500.
    buy, sell = parse_moomoo_trades(MOOMOO_TRADES)[2026]
    assert buy["proceeds"] == pytest.approx(-500.0)
    assert buy["commission"] == pytest.approx(-1.08)
    assert sell["proceeds"] == pytest.approx(240.0)


def test_moomoo_positions():
    (pos,) = parse_moomoo_positions(MOOMOO_POSITIONS)
    assert pos["symbol"] == "CCC"
    assert pos["quantity"] == 3.0
    assert pos["unrealized_pnl"] == 75.0
    assert pos["cost_basis"] == 300.0


# --- ingestion through the API --------------------------------------------------------------


def _upload(client: TestClient, path: Path):
    with path.open("rb") as f:
        return client.post("/api/upload", files={"file": (upload_name(path.name), f, "text/csv")})


def test_upload_rejects_unsupported_filename(client: TestClient):
    res = client.post("/api/upload", files={"file": ("notes.csv", b"a,b\n1,2\n", "text/csv")})
    assert res.status_code == 400


def test_upload_ingests_and_is_idempotent(client: TestClient):
    assert _upload(client, IBKR_2024).status_code == 200
    assert _upload(client, IBKR_2024).status_code == 200  # same (account, year): replace, not dup
    assert client.get("/api/years").json() == [2024]
    holdings = client.get("/api/holdings", params={"year": 2024}).json()
    assert {p["symbol"] for p in holdings["positions"]} == {"AAA", "BBB"}
    assert holdings["totals"]["current_value"] == pytest.approx(1325.0)
    trades = client.get("/api/trades", params={"year": 2024}).json()["trades"]
    assert len(trades) == 2  # re-upload must not double the rows


def test_preview_flags_already_imported(client: TestClient):
    with IBKR_2024.open("rb") as f:
        first = client.post("/api/preview", files={"file": (IBKR_2024.name, f, "text/csv")}).json()
    assert first["already_imported"] is False
    _upload(client, IBKR_2024)
    with IBKR_2024.open("rb") as f:
        second = client.post("/api/preview", files={"file": (IBKR_2024.name, f, "text/csv")}).json()
    assert second["already_imported"] is True
    assert second["trade_count"] == 2
    assert second["dividend_count"] == 1


def test_corrupt_ibkr_file_returns_422_not_500(client: TestClient):
    name = "U0000009_2025_2025.csv"
    res = client.post("/api/preview", files={"file": (name, b"garbage\n", "text/csv")})
    assert res.status_code == 422


def test_moomoo_upload_creates_statements(client: TestClient):
    assert _upload(client, MOOMOO_TRADES).status_code == 200
    assert _upload(client, MOOMOO_POSITIONS).status_code == 200
    assert "moomoo" in client.get("/api/brokers").json()
    trades = client.get("/api/trades", params={"year": 2026}).json()["trades"]
    assert len(trades) == 2
    holdings = client.get("/api/holdings", params={"year": 2026}).json()
    assert holdings["positions"][0]["symbol"] == "CCC"
