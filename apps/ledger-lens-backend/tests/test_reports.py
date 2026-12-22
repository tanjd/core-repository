"""Realized-P&L, withholding and risk endpoints, driven through real fixture uploads."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from conftest import upload_name

FIXTURES = Path(__file__).parent / "fixtures"
ALL = [
    "U0000001_2024_2024.csv",
    "U0000001_2025_2025.csv",
    "moomoo-history.csv",
    "moomoo-positions.csv",
]


@pytest.fixture
def loaded(client: TestClient) -> TestClient:
    for name in ALL:
        with (FIXTURES / name).open("rb") as f:
            assert (
                client.post(
                    "/api/upload", files={"file": (upload_name(name), f, "text/csv")}
                ).status_code
                == 200
            )
    return client


def test_realized_matches_ibkr_reported_and_crosses_statements(loaded: TestClient):
    data = loaded.get("/api/realized", params={"year": 2025}).json()
    by = {s["symbol"]: s for s in data["by_symbol"]}
    # Bought in the 2024 statement, sold in 2025 — only possible by matching across files.
    assert by["AAA"]["gain"] == pytest.approx(296.8)
    assert by["AAA"]["broker_reported"] == pytest.approx(296.8)  # reconciles with IBKR's figure
    assert by["BBB"]["gain"] == pytest.approx(-53.0)
    assert by["BBB"]["broker_reported"] == pytest.approx(-53.0)
    (summary,) = data["summaries"]  # IBKR only: the 2026 moomoo lot is outside this year
    assert summary["broker"] == "ibkr"
    assert summary["gain"] == pytest.approx(243.8)
    assert summary["long_term_gain"] == pytest.approx(243.8)  # 396-day holds
    assert (summary["winners"], summary["losers"]) == (1, 1)
    assert data["warnings"] == []


def test_realized_moomoo_has_no_broker_figure_and_is_short_term(loaded: TestClient):
    data = loaded.get("/api/realized", params={"year": 2026, "broker": "moomoo"}).json()
    (row,) = data["by_symbol"]
    assert row["symbol"] == "CCC"
    assert row["broker_reported"] is None
    assert row["short_term_gain"] == pytest.approx(239 - 2 * 501.08 / 5)
    assert row["long_term_gain"] == 0


def test_realized_all_years_lists_years_and_per_year_totals(loaded: TestClient):
    data = loaded.get("/api/realized").json()
    assert data["years"] == [2025, 2026]
    assert [(y["year"], y["broker"], round(y["gain"], 1)) for y in data["by_year"]] == [
        (2025, "ibkr", 243.8),
        (2026, "moomoo", 38.6),
    ]


def test_realized_summaries_never_blend_brokers(loaded: TestClient):
    summaries = loaded.get("/api/realized").json()["summaries"]
    assert {(s["broker"], round(s["gain"], 1)) for s in summaries} == {
        ("ibkr", 243.8),
        ("moomoo", 38.6),
    }


def test_realized_flags_sells_with_no_imported_buy(client: TestClient):
    # Only the 2025 file: the lots were opened in a statement that was never imported.
    name = "U0000001_2025_2025.csv"
    with (FIXTURES / name).open("rb") as f:
        client.post("/api/upload", files={"file": (upload_name(name), f, "text/csv")})
    data = client.get("/api/realized", params={"year": 2025}).json()
    assert data["lots"] == []
    assert len(data["warnings"]) == 2


def test_withholding_effective_rate_and_excess(loaded: TestClient):
    data = loaded.get("/api/withholding", params={"year": 2024}).json()
    (row,) = data["by_symbol"]
    assert row["symbol"] == "AAA"
    assert row["gross_dividends"] == 10
    assert row["tax_withheld"] == 3
    assert row["effective_rate_pct"] == pytest.approx(30)
    assert row["excess_over_15pct"] == pytest.approx(1.5)
    assert data["summaries"][0]["tax_withheld"] == 3


def test_withholding_all_years_sums(loaded: TestClient):
    (s,) = loaded.get("/api/withholding").json()["summaries"]
    assert s["gross_dividends"] == pytest.approx(14)
    assert s["tax_withheld"] == pytest.approx(4.2)


def test_risk_single_position_is_fully_concentrated(loaded: TestClient):
    data = loaded.get("/api/risk", params={"year": 2025}).json()
    assert data["position_count"] == 1
    assert data["top1_pct"] == pytest.approx(100)
    assert data["hhi"] == pytest.approx(10_000)
    assert data["effective_positions"] == pytest.approx(1)
    assert data["cash_pct"] == pytest.approx(1700 / 2400 * 100)
    assert data["mixed_currency"] is False


def test_risk_two_equal_positions(loaded: TestClient):
    data = loaded.get("/api/risk", params={"year": 2024}).json()
    assert data["position_count"] == 2
    assert data["top1_pct"] == pytest.approx(1100 / 1325 * 100)
    assert data["effective_positions"] == pytest.approx(
        1 / ((1100 / 1325) ** 2 + (225 / 1325) ** 2)
    )
    assert [p["symbol"] for p in data["largest"]] == ["AAA", "BBB"]


def test_risk_moomoo_only_has_no_cash_figure(loaded: TestClient):
    data = loaded.get("/api/risk", params={"year": 2026, "broker": "moomoo"}).json()
    assert data["cash_pct"] is None
    assert data["broker_exposure"][0]["label"] == "moomoo"


def test_risk_404_when_empty(client: TestClient):
    assert client.get("/api/risk").status_code == 404


def test_symbols_lists_every_ticker(loaded: TestClient):
    assert loaded.get("/api/symbols").json() == ["AAA", "BBB", "CCC"]


def test_symbol_detail_pulls_everything_together(loaded: TestClient):
    d = loaded.get("/api/symbols/AAA").json()
    assert d["description"] == "ALPHA CORP"
    assert [(p["year"], p["quantity"]) for p in d["positions"]] == [(2024, 10), (2025, 4)]
    assert [t["direction"] for t in d["trades"]] == ["buy", "sell"]
    assert [x["gross_amount"] for x in d["dividends"]] == [10, 4]
    assert d["withholding_total"] == pytest.approx(4.2)
    assert [round(lot["gain"], 1) for lot in d["lots"]] == [296.8]


def test_symbol_detail_respects_broker_filter_and_404s(loaded: TestClient):
    assert loaded.get("/api/symbols/AAA", params={"broker": "moomoo"}).status_code == 404
    assert loaded.get("/api/symbols/ZZZ").status_code == 404
    assert loaded.get("/api/symbols/CCC", params={"broker": "moomoo"}).json()["lots"]
