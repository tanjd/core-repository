"""Display-currency rates, sourced only from IBKR's Forex Balances section."""

from __future__ import annotations

from pathlib import Path

import pytest
from app.parser.base import parse_ibkr_csv
from app.parser.sections.fx import parse_fx_rates
from fastapi.testclient import TestClient

FIXTURES = Path(__file__).parent / "fixtures"


def _upload(client: TestClient, *names: str) -> None:
    for name in names:
        with (FIXTURES / name).open("rb") as f:
            assert (
                client.post("/api/upload", files={"file": (name, f, "text/csv")}).status_code == 200
            )


def test_parser_reads_non_base_currencies_only():
    rates = parse_fx_rates(parse_ibkr_csv(FIXTURES / "U0000001_2025_2025.csv"))
    # The USD (base) row and the Total row are skipped.
    assert rates == [{"currency": "SGD", "usd_per_unit": pytest.approx(0.7776)}]


def test_parser_returns_nothing_when_the_section_is_absent():
    assert parse_fx_rates({}) == []
    assert parse_fx_rates({"Forex Balances": [{"Asset Category": "Total"}]}) == []


def test_fx_endpoint_is_empty_before_any_upload(client: TestClient):
    assert client.get("/api/fx").json() == {"base": "USD", "rates": []}


def test_fx_endpoint_inverts_ibkr_close_price_and_names_its_source(client: TestClient):
    _upload(client, "U0000001_2025_2025.csv")
    (sgd,) = client.get("/api/fx").json()["rates"]
    assert sgd["currency"] == "SGD"
    assert sgd["per_usd"] == pytest.approx(1 / 0.7776)  # multiply a USD amount by this
    assert sgd["as_of"] == "2025-12-31"
    assert "IBKR" in sgd["source"]


def test_newest_statement_wins_per_currency(client: TestClient):
    _upload(client, "U0000001_2024_2024.csv", "U0000001_2025_2025.csv")
    (sgd,) = client.get("/api/fx").json()["rates"]
    assert sgd["as_of"] == "2025-12-31"
    assert sgd["per_usd"] == pytest.approx(1 / 0.7776)


def test_reingesting_does_not_duplicate_rates(client: TestClient):
    _upload(client, "U0000001_2025_2025.csv")
    assert client.post("/api/admin/reingest").status_code == 200
    assert len(client.get("/api/fx").json()["rates"]) == 1
