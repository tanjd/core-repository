"""Rifugio Lagazuoi — server-rendered month calendar at rifugiolagazuoi.com.

Each day cell is `<td class="libero">` (bookable) or `<td class="chiuso">` (not). A bookable day
carries a modal listing beds per room type ("... n. 4 posti letto disponibili"); we require the
total beds to cover the party. Month navigation: the header's links carry `prm` (the current
month index); `?prm=<current>&chm=<delta months>` jumps there, so we read the current index and
month from the base page rather than hardcoding the index scheme.

Spec: `lagazuoi`.
"""

import re
from calendar import monthrange
from datetime import date

from rifugio_alerter.providers import http
from rifugio_alerter.providers.base import Availability, SelfTest, register

URL = "https://rifugiolagazuoi.com/IT/disponibilita.php"
MONTHS = [
    "gennaio",
    "febbraio",
    "marzo",
    "aprile",
    "maggio",
    "giugno",
    "luglio",
    "agosto",
    "settembre",
    "ottobre",
    "novembre",
    "dicembre",
]
_HEADER = re.compile(r'<th colspan="5"[^>]*>\s*([A-Za-zàè]+)\s+(\d{4})\s*</th>')
_PRM = re.compile(r"\?prm=(\d+)&(?:amp;)?chm=")
_BEDS = re.compile(r"n\.\s*(\d+)\s+posti letto", re.I)


def month_of(html: str) -> tuple[int, int] | None:
    m = _HEADER.search(html)
    if not m or m.group(1).lower() not in MONTHS:
        return None
    return int(m.group(2)), MONTHS.index(m.group(1).lower()) + 1


def day_status(html: str, day: int) -> tuple[bool, int | None] | None:
    """Return (bookable, total_beds_or_None) for `day`, or None if the day cell is absent.

    Whitespace between tags is tolerated (`\\s*`): the live page is compact today, but a
    reformatted page must not turn every check into "day not found".
    """
    free = re.search(
        rf'<td class="libero"[^>]*>\s*<a data-open="giorno-{day}"[^>]*>\s*{day}\s*</a>\s*</td>'
        rf'\s*<div[^>]*id="giorno-{day}"[^>]*>\s*<div class="dettagli">(.*?)</div>',
        html,
        re.S,
    )
    if free:
        beds = [int(b) for b in _BEDS.findall(free.group(1))]
        return True, (sum(beds) if beds else None)
    if re.search(rf'<td class="chiuso"[^>]*>\s*{day}\s*</td>', html):
        return False, None
    return None


class Lagazuoi:
    async def check(self, url: str, night: date, party_size: int) -> Availability:
        async with http.client() as c:
            base = await c.get(URL)
            base.raise_for_status()
            here, prm = month_of(base.text), _PRM.search(base.text)
            if here is None or prm is None:
                return Availability(None, "lagazuoi calendar header not found")
            delta = (night.year - here[0]) * 12 + (night.month - here[1])
            if delta:
                page = await c.get(URL, params={"prm": prm.group(1), "chm": str(delta)})
                page.raise_for_status()
                html = page.text
            else:
                html = base.text
        if month_of(html) != (night.year, night.month):
            return Availability(None, "lagazuoi navigated to the wrong month")
        status = day_status(html, night.day)
        if status is None:
            return Availability(None, f"day {night.day} not found in calendar")
        bookable, beds = status
        if not bookable:
            return Availability(False)
        if beds is not None and beds < party_size:
            return Availability(False, f"only {beds} bed(s) left")
        return Availability(True, f"{beds} bed(s)" if beds is not None else "")

    async def selftest(self, url: str) -> SelfTest:
        async with http.client() as c:
            resp = await c.get(URL)
            resp.raise_for_status()
        return validate_calendar(resp.text)


def validate_calendar(html: str) -> SelfTest:
    """The page must show a month header, the nav `prm`, and one libero/chiuso cell per day."""
    here = month_of(html)
    if here is None:
        return SelfTest(False, "month header not found")
    if _PRM.search(html) is None:
        return SelfTest(False, "month navigation (prm) not found")
    cells = len(re.findall(r'<td class="(?:libero|chiuso)"', html))
    expected = monthrange(*here)[1]
    if cells != expected:
        return SelfTest(False, f"found {cells} day cells for a {expected}-day month")
    return SelfTest(True, f"{cells} day cells for {here[1]:02d}/{here[0]}")


register("lagazuoi")(Lagazuoi)
