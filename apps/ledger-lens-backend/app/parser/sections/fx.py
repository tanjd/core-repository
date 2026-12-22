"""Parser for IBKR's Forex Balances section — the only place a statement prints exchange rates."""

from __future__ import annotations

from typing import Any


def parse_fx_rates(sections: dict[str, list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Return [{currency, usd_per_unit}] for each non-base currency the account held.

    ``Close Price`` is the value of one unit of the currency in the base currency at the
    statement's last day. The base-currency row (rate 1) and the Total row are skipped.
    """
    rates: list[dict[str, Any]] = []
    for row in sections.get("Forex Balances", []):
        if str(row.get("Asset Category", "")).strip() != "Forex":
            continue
        base = str(row.get("Currency", "")).strip()
        currency = str(row.get("Description", "")).strip()
        if not currency or currency == base:
            continue
        try:
            price = float(str(row.get("Close Price", "")).replace(",", ""))
        except ValueError:
            continue
        if price > 0:
            rates.append({"currency": currency, "usd_per_unit": price})
    return rates
