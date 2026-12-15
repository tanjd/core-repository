"""Adapter tests against saved real responses (tests/fixtures) via a mocked HTTP transport."""

import json
import re
from datetime import date
from pathlib import Path

import httpx
import pytest

from rifugio_alerter.providers import get_provider, http
from rifugio_alerter.providers.bsuedtirol import guests_param, night_available
from rifugio_alerter.providers.bukly import parse_priced_dates
from rifugio_alerter.providers.lagazuoi import day_status, month_of

FIX = Path(__file__).parent / "fixtures"


def mock_http(monkeypatch: pytest.MonkeyPatch, handler) -> list[httpx.Request]:
    seen: list[httpx.Request] = []

    def respond(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler(request)

    monkeypatch.setattr(
        http, "client", lambda: httpx.AsyncClient(transport=httpx.MockTransport(respond))
    )
    return seen


# --- BookingSüdtirol (Fanes / Lavarella / Pederü) ---------------------------------------


def test_bsuedtirol_guest_layouts():
    assert guests_param(2, split=False) == "[[18,18]]"
    assert guests_param(2, split=True) == "[[18],[18]]"


def test_bsuedtirol_night_available_from_real_payload():
    payload = json.loads((FIX / "bsuedtirol_fanes_2027-06.json").read_text())
    assert night_available(payload, date(2027, 6, 5))  # listed with a 06-06 departure
    assert not night_available(payload, date(2027, 6, 23))  # not listed at all
    assert not night_available(
        payload, date(2027, 6, 14)
    )  # 1-night departure listed but minimum_stay_not_fulfilled


async def test_bsuedtirol_request_shape(monkeypatch):
    payload = (FIX / "bsuedtirol_fanes_2027-06.json").read_text()
    seen = mock_http(monkeypatch, lambda r: httpx.Response(200, text=payload))
    result = await get_provider("bsuedtirol:13004:split").check("", date(2027, 6, 5), 2)
    assert result.available is True
    req = seen[0]
    assert req.url.path == "/v6/properties/13004/availabilities"
    assert req.url.params["from"] == "2027-06-01" and req.url.params["to"] == "2027-06-30"
    assert req.url.params["guests"] == "[[18],[18]]"


async def test_bsuedtirol_unexpected_payload_is_unknown(monkeypatch):
    mock_http(monkeypatch, lambda r: httpx.Response(200, json={"error": "nope"}))
    assert (await get_provider("bsuedtirol:1").check("", date(2027, 6, 5), 2)).available is None


async def test_http_error_propagates_for_checker_to_treat_as_unknown(monkeypatch):
    mock_http(monkeypatch, lambda r: httpx.Response(503))
    with pytest.raises(httpx.HTTPStatusError):
        await get_provider("bsuedtirol:1").check("", date(2027, 6, 5), 2)


# --- Bukly (Scotoni / Col Gallina) -------------------------------------------------------


def test_bukly_priced_dates_from_real_page():
    priced = parse_priced_dates((FIX / "bukly_scotoni.html").read_text())
    assert priced is not None
    assert "2027-06-05" in priced
    assert "2027-06-23" not in priced


def test_bukly_unrecognised_page_is_none():
    assert parse_priced_dates("<html>maintenance</html>") is None


async def test_bukly_request_shape_and_result(monkeypatch):
    page = (FIX / "bukly_scotoni.html").read_text()
    seen = mock_http(monkeypatch, lambda r: httpx.Response(200, text=page))
    prov = get_provider("bukly")
    url = "https://scotoni.bukly.com/booking?freeSearch=1"
    assert (await prov.check(url, date(2027, 6, 23), 2)).available is False
    assert (await prov.check(url, date(2027, 6, 5), 2)).available is True
    q = seen[0].url.params
    assert (q["rooms"], q["checkin"], q["checkout"]) == ("2", "2027-06-23", "2027-06-24")
    assert seen[0].url.host == "scotoni.bukly.com"


async def test_bukly_rejects_foreign_host(monkeypatch):
    mock_http(monkeypatch, lambda r: pytest.fail("must not fetch"))
    result = await get_provider("bukly").check("https://evil.example/x", date(2027, 6, 5), 2)
    assert result.available is None


# --- Lagazuoi ---------------------------------------------------------------------------


def _compact(html: str) -> str:
    """The live page has no whitespace between tags; the checked-in fixture was pretty-printed
    by the repo formatter, so test both shapes."""
    return re.sub(r">\s+<", "><", html)


@pytest.mark.parametrize("shape", [lambda h: h, _compact], ids=["pretty", "compact"])
def test_lagazuoi_parses_real_calendar(shape):
    html = shape((FIX / "lagazuoi_2027-06.html").read_text())
    assert month_of(html) == (2027, 6)
    assert day_status(html, 7) == (True, 1)  # bookable, 1 bed left
    assert day_status(html, 23) == (False, None)
    assert day_status(html, 31) is None  # June has no 31st
    assert day_status(html, 2) == (False, None)  # not confused by day 22 / 12 cells


async def test_lagazuoi_navigates_and_checks_beds(monkeypatch):
    june = (FIX / "lagazuoi_2027-06.html").read_text()
    december = june.replace("Giugno 2027", "Dicembre 2026").replace("prm=18", "prm=12")

    def handler(r: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=june if "chm" in r.url.params else december)

    seen = mock_http(monkeypatch, handler)
    prov = get_provider("lagazuoi")
    assert (await prov.check("", date(2027, 6, 23), 2)).available is False
    one_bed = await prov.check("", date(2027, 6, 7), 2)
    assert one_bed.available is False and "1 bed" in one_bed.detail
    assert (await prov.check("", date(2027, 6, 7), 1)).available is True
    nav = next(r for r in seen if "chm" in r.url.params)
    assert (nav.url.params["prm"], nav.url.params["chm"]) == ("12", "6")


async def test_lagazuoi_header_missing_is_unknown(monkeypatch):
    mock_http(monkeypatch, lambda r: httpx.Response(200, text="<html></html>"))
    assert (await get_provider("lagazuoi").check("", date(2027, 6, 7), 2)).available is None
