"""BookingSüdtirol widget API — used by Fanes, Lavarella and Pederü.

`GET /v6/properties/<id>/availabilities?from&to&guests` returns the arrival dates that can be
booked for the given guests, each with candidate departure dates and a `rule`. A single night is
available iff the day after `night` is a departure for arrival == `night` with rule
`departure_possible` — other rules (e.g. `minimum_stay_not_fulfilled`) are listed but NOT bookable.

Spec: `bsuedtirol:<property_id>[:split]`. `split` sends every guest as their own "room" instead
of one room holding the whole party — needed for dormitory huts (Lavarella) where each person
books a bed individually.
"""

import json
from calendar import monthrange
from datetime import date, timedelta

from rifugio_alerter.providers import http
from rifugio_alerter.providers.base import Availability, SelfTest, register

API = "https://api.widgets.bookingsuedtirol.com/v6"
ADULT_AGE = 18
BOOKABLE_RULE = "departure_possible"
KNOWN_RULES = {BOOKABLE_RULE, "minimum_stay_not_fulfilled"}


def guests_param(party_size: int, split: bool) -> str:
    guests = [[ADULT_AGE] for _ in range(party_size)] if split else [[ADULT_AGE] * party_size]
    return json.dumps(guests, separators=(",", ":"))


def night_available(payload: list[dict], night: date) -> bool:
    departure = (night + timedelta(days=1)).isoformat()
    return any(
        entry["date"] == night.isoformat()
        and any(
            d["departure"] == departure and d.get("rule") == BOOKABLE_RULE
            for d in entry.get("departures", [])
        )
        for entry in payload
    )


def validate_payload(payload: object) -> str | None:
    """Return a problem description if `payload` isn't the availabilities shape we parse."""
    if not isinstance(payload, list):
        return f"availabilities is {type(payload).__name__}, expected a list"
    rules: set[str] = set()
    for entry in payload:
        if not isinstance(entry, dict) or not isinstance(entry.get("date"), str):
            return "availability entry without a string 'date'"
        deps = entry.get("departures")
        if not isinstance(deps, list):
            return "availability entry without a 'departures' list"
        for d in deps:
            if not isinstance(d, dict) or not isinstance(d.get("departure"), str):
                return "departure without a string 'departure'"
            rules.add(str(d.get("rule")))
    if unknown := rules - KNOWN_RULES:
        return f"unknown departure rule(s) {sorted(unknown)} - check bookable semantics"
    return None


class BookingSuedtirol:
    def __init__(self, property_id: str, *options: str) -> None:
        self.property_id = int(property_id)
        self.split = "split" in options

    async def check(self, url: str, night: date, party_size: int) -> Availability:
        params = {
            "from": night.replace(day=1).isoformat(),
            "to": night.replace(day=monthrange(night.year, night.month)[1]).isoformat(),
            "guests": guests_param(party_size, self.split),
        }
        async with http.client() as c:
            resp = await c.get(f"{API}/properties/{self.property_id}/availabilities", params=params)
            resp.raise_for_status()
            payload = resp.json()
        if not isinstance(payload, list):
            return Availability(None, "unexpected availabilities payload")
        return Availability(night_available(payload, night))

    async def selftest(self, url: str) -> SelfTest:
        first = (date.today().replace(day=1) + timedelta(days=32)).replace(day=1)  # next month
        params = {
            "from": first.isoformat(),
            "to": first.replace(day=monthrange(first.year, first.month)[1]).isoformat(),
            "guests": guests_param(2, self.split),
        }
        base = f"{API}/properties/{self.property_id}"
        async with http.client() as c:
            rooms = await c.get(f"{base}/rooms", params={"lang": "en", "sourceId": "98"})
            rooms.raise_for_status()
            avail = await c.get(f"{base}/availabilities", params=params)
            avail.raise_for_status()
        listing = rooms.json()
        listing = listing.get("rooms") if isinstance(listing, dict) else listing
        if not isinstance(listing, list) or not listing:
            return SelfTest(False, f"property {self.property_id} lists no rooms (wrong id?)")
        if problem := validate_payload(avail.json()):
            return SelfTest(False, problem)
        return SelfTest(True, f"{len(listing)} room types")


register("bsuedtirol")(BookingSuedtirol)
