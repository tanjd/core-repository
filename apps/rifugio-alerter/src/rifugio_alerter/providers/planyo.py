"""Planyo booking calendar — used by Rifugio Biella.

Planyo's own UI makes you pick a room and then look at that room's calendar. The calendar feed
behind it (`fetch-sch.php?id=<site>&is_day=1&start&end`) is JSONP and, without a `resource_id`,
returns one entry per room per night: `{"resourceId", "start", "av", "item_type": "av"}` where
`av` is the number of free beds (0 = full, closed or not released yet). One request therefore
covers every room.

A night is available iff the free beds summed over all rooms cover the party (a hut group is
normally split across dorm rooms). Rooms are not required to hold the whole party.

Spec: `planyo:<site_id>` (Biella is `planyo:67368`).
"""

import json
from datetime import date, timedelta

from rifugio_alerter.providers import http
from rifugio_alerter.providers.base import Availability, SelfTest, register

FEED = "https://www.planyo.com/fetch-sch.php"


def parse_feed(text: str) -> list[dict] | None:
    """Unwrap the JSONP envelope; None if it isn't a list of entries."""
    start, end = text.find("("), text.rfind(")")
    if start == -1 or end <= start:
        return None
    try:
        data = json.loads(text[start + 1 : end])
    except ValueError:
        return None
    if not isinstance(data, list) or not all(isinstance(e, dict) for e in data):
        return None
    return data


def free_beds(entries: list[dict], night: date) -> dict[str, int] | None:
    """Free beds per room (resource id) on `night`, or None if the feed has no entry for it."""
    rooms: dict[str, int] = {}
    for e in entries:
        if e.get("item_type") != "av" or not str(e.get("start", "")).startswith(night.isoformat()):
            continue
        beds = e.get("av")
        if not isinstance(beds, int) or isinstance(beds, bool):
            return None
        rooms[str(e.get("resourceId"))] = beds
    return rooms or None


async def _fetch(site_id: int, start: date, end: date) -> list[dict] | None:
    params = {
        "callback": "cb",
        "id": str(site_id),
        "elid": "rifugio-alerter",
        "is_day": "1",
        "show_count": "1",
        "start": start.isoformat(),
        "end": end.isoformat(),
    }
    async with http.client() as c:
        resp = await c.get(FEED, params=params)
        resp.raise_for_status()
    return parse_feed(resp.text)


class Planyo:
    def __init__(self, site_id: str) -> None:
        self.site_id = int(site_id)

    async def check(self, url: str, night: date, party_size: int) -> Availability:
        entries = await _fetch(self.site_id, night, night + timedelta(days=1))
        if entries is None:
            return Availability(None, "planyo feed shape changed (not a JSONP list)")
        rooms = free_beds(entries, night)
        if rooms is None:
            return Availability(None, "planyo feed has no availability entry for that night")
        total = sum(rooms.values())
        return Availability(total >= party_size, f"{total} free beds in {len(rooms)} rooms")

    async def selftest(self, url: str) -> SelfTest:
        night = date.today() + timedelta(days=30)
        entries = await _fetch(self.site_id, night, night + timedelta(days=1))
        if entries is None:
            return SelfTest(False, "feed is not a JSONP list of entries")
        rooms = free_beds(entries, night)
        if rooms is None:
            return SelfTest(False, f"no 'av' entries for site {self.site_id} (wrong id?)")
        return SelfTest(True, f"{len(rooms)} rooms")


register("planyo")(Planyo)
