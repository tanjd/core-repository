from datetime import date

import pytest

from rifugio_alerter.inputs import parse_date, parse_party

TODAY = date(2026, 12, 15)


@pytest.mark.parametrize(
    "text",
    ["2027-06-23", "23/06/2027", "23-06-2027", "23.06.2027", "23 Jun 2027", "23 June 2027",
     "Jun 23 2027", "June 23, 2027", "  23   jun  2027 "],
)  # fmt: skip
def test_parse_date_formats_with_year(text):
    assert parse_date(text, TODAY) == date(2027, 6, 23)


@pytest.mark.parametrize("text", ["23 Jun", "23 june", "Jun 23", "23/06", "23.06"])
def test_parse_date_without_year_means_next_occurrence(text):
    assert parse_date(text, TODAY) == date(2027, 6, 23)  # June already passed? no: next is 2027
    assert parse_date(text, date(2027, 1, 10)) == date(2027, 6, 23)
    assert parse_date(text, date(2027, 6, 24)) == date(2028, 6, 23)  # rolled to next year
    assert parse_date(text, date(2027, 6, 23)) == date(2027, 6, 23)  # today counts


def test_parse_date_rejects_garbage_and_past():
    with pytest.raises(ValueError, match="couldn't read"):
        parse_date("next tuesday", TODAY)
    with pytest.raises(ValueError, match="past"):
        parse_date("2026-12-14", TODAY)
    assert parse_date("2026-12-15", TODAY) == TODAY


def test_parse_party():
    assert parse_party(" 2 ") == 2
    for bad in ("two", "0", "21", "-1", ""):
        with pytest.raises(ValueError):
            parse_party(bad)
