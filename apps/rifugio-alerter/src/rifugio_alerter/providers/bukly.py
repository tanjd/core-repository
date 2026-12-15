"""Bukly booking engine (`<hut>.bukly.com`) — used by Scotoni and Col Gallina.

Bukly is an Inertia app: the page embeds its props as JSON in `<script data-page="app">`. With
`checkin`/`checkout`/`rooms` (= number of guests) in the query string, the server fills
`bookingEngine.calendarMinPrices.prices` with every check-in date that has a bookable price for
that party. A night is available iff its date is priced there.

Spec: `bukly`. The host comes from the watch URL.
"""

import json
import re
from datetime import date, timedelta
from urllib.parse import urlsplit

from rifugio_alerter.providers import http
from rifugio_alerter.providers.base import Availability, SelfTest, register

_DATA_PAGE = re.compile(r'<script data-page="app" type="application/json">(.*?)</script>', re.S)


def parse_priced_dates(html: str) -> set[str] | None:
    """Return the set of bookable check-in dates, or None if the page shape is unrecognised."""
    m = _DATA_PAGE.search(html)
    if not m:
        return None
    try:
        engine = json.loads(m.group(1))["props"]["bookingEngine"]
        prices = engine["calendarMinPrices"]["prices"]
        restricted = set(engine["calendarRestrictions"]["checkinRestricted"])
    except KeyError, TypeError, ValueError:
        return None
    if not isinstance(prices, dict):
        return None
    return {d for d in prices if d not in restricted}


def validate_page(html: str) -> str | None:
    """Return a problem description if the page lacks the calendar data `check` reads."""
    m = _DATA_PAGE.search(html)
    if not m:
        return "no <script data-page> JSON on the page"
    try:
        engine = json.loads(m.group(1))["props"]["bookingEngine"]
        prices = engine["calendarMinPrices"]["prices"]
        restr = engine["calendarRestrictions"]
        restr["minDate"], restr["maxDate"], restr["checkinRestricted"]  # noqa: B018
    except (KeyError, TypeError, ValueError) as exc:
        return f"calendar data missing ({type(exc).__name__}: {exc})"
    if not isinstance(prices, dict | list) or not isinstance(restr["checkinRestricted"], list):
        return "calendar data has unexpected types"
    return None


class Bukly:
    async def check(self, url: str, night: date, party_size: int) -> Availability:
        host = urlsplit(url).netloc
        if not host.endswith(".bukly.com"):
            return Availability(None, f"not a bukly host: {host!r}")
        params = {
            "freeSearch": "1",
            "rooms": str(party_size),
            "checkin": night.isoformat(),
            "checkout": (night + timedelta(days=1)).isoformat(),
        }
        async with http.client() as c:
            resp = await c.get(f"https://{host}/booking", params=params)
            resp.raise_for_status()
        priced = parse_priced_dates(resp.text)
        if priced is None:
            return Availability(None, "bukly page shape changed (no calendarMinPrices)")
        return Availability(night.isoformat() in priced)

    async def selftest(self, url: str) -> SelfTest:
        host = urlsplit(url).netloc
        if not host.endswith(".bukly.com"):
            return SelfTest(False, f"not a bukly host: {host!r}")
        async with http.client() as c:
            resp = await c.get(f"https://{host}/booking", params={"freeSearch": "1"})
            resp.raise_for_status()
        problem = validate_page(resp.text)
        return SelfTest(problem is None, problem or "calendar data present")


register("bukly")(Bukly)
