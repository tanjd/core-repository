"""Parsing of free-text user input (dates, party size); ValueErrors carry friendly messages."""

from datetime import date, datetime

MAX_PARTY = 20
DATE_HELP = "Try 23 Jun, 23/06/2027 or 2027-06-23."
_WITH_YEAR = (
    "%Y-%m-%d",
    "%d/%m/%Y",
    "%d-%m-%Y",
    "%d.%m.%Y",
    "%d %b %Y",
    "%d %B %Y",
    "%b %d %Y",
    "%B %d %Y",
)
_NO_YEAR = ("%d %b", "%d %B", "%b %d", "%B %d", "%d/%m", "%d.%m")


def parse_date(text: str, today: date) -> date:
    """Parse a night. A date without a year means its next occurrence. Past dates are rejected."""
    t = " ".join(text.strip().replace(",", " ").split())
    found: date | None = None
    for fmt in _WITH_YEAR:
        try:
            found = datetime.strptime(t, fmt).date()
            break
        except ValueError:
            continue
    if found is None:
        for fmt in _NO_YEAR:
            try:
                found = datetime.strptime(f"{t} {today.year}", f"{fmt} %Y").date()
            except ValueError:
                continue
            if found < today:
                found = found.replace(year=today.year + 1)
            break
    if found is None:
        raise ValueError(f"I couldn't read that date. {DATE_HELP}")
    if found < today:
        raise ValueError("That night is in the past.")
    return found


def parse_party(text: str) -> int:
    try:
        n = int(text.strip())
    except ValueError:
        raise ValueError("Please send a number, like 2.") from None
    if not 1 <= n <= MAX_PARTY:
        raise ValueError(f"Party size must be between 1 and {MAX_PARTY}.")
    return n
