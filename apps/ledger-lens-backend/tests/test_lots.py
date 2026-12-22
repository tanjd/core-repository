"""FIFO lot matcher — pure unit tests, no DB."""

from __future__ import annotations

from datetime import date, datetime

import pytest
from app.services.lots import Split, TradeInput, match_lots, parse_split_ratio


def _t(direction: str, qty: float, price: float, when: str, fee: float = 0.0, symbol: str = "AAA"):
    sign = 1 if direction == "buy" else -1
    return TradeInput(
        broker="ibkr",
        account_id="U1",
        symbol=symbol,
        currency="USD",
        trade_date=datetime.fromisoformat(when),
        quantity=sign * qty,
        direction=direction,
        proceeds=-sign * qty * price,
        commission=-fee,
    )


def test_simple_round_trip_includes_commission_on_both_sides():
    res = match_lots(
        [
            _t("buy", 10, 100, "2025-01-02T10:00", fee=2),
            _t("sell", 10, 110, "2025-02-02T10:00", fee=2),
        ]
    )
    (lot,) = res.closed
    assert lot.cost == pytest.approx(1002)
    assert lot.proceeds == pytest.approx(1098)
    assert lot.gain == pytest.approx(96)
    assert lot.term == "short"
    assert res.unmatched == []


def test_fifo_order_and_partial_lot_split():
    res = match_lots(
        [
            _t("buy", 10, 100, "2024-01-01T10:00"),
            _t("buy", 10, 200, "2024-06-01T10:00"),
            _t("sell", 15, 300, "2025-01-01T10:00"),
        ]
    )
    first, second = res.closed
    assert (first.quantity, first.cost) == (10, 1000)  # oldest lot fully consumed first
    assert (second.quantity, second.cost) == (5, 1000)  # then half of the 200 lot
    assert first.gain + second.gain == pytest.approx(15 * 300 - 2000)


def test_sell_commission_is_split_pro_rata_across_lots():
    res = match_lots(
        [
            _t("buy", 5, 10, "2024-01-01T10:00"),
            _t("buy", 5, 10, "2024-01-02T10:00"),
            _t("sell", 10, 20, "2024-02-01T10:00", fee=4),
        ]
    )
    assert [c.proceeds for c in res.closed] == [pytest.approx(98), pytest.approx(98)]


def test_long_term_threshold_is_strictly_more_than_365_days():
    exactly = match_lots(
        [_t("buy", 1, 1, "2024-01-01T10:00"), _t("sell", 1, 2, "2024-12-31T10:00")]
    )
    over = match_lots([_t("buy", 1, 1, "2024-01-01T10:00"), _t("sell", 1, 2, "2025-01-02T10:00")])
    assert exactly.closed[0].holding_days == 365
    assert exactly.closed[0].term == "short"
    assert over.closed[0].term == "long"


def test_sell_with_no_history_is_unmatched_not_a_fake_gain():
    res = match_lots([_t("sell", 4, 50, "2025-03-01T10:00")])
    assert res.closed == []
    (gap,) = res.unmatched
    assert gap.quantity == 4


def test_partially_unmatched_sell_still_matches_what_it_can():
    res = match_lots([_t("buy", 3, 10, "2025-01-01T10:00"), _t("sell", 5, 20, "2025-02-01T10:00")])
    assert res.closed[0].quantity == 3
    assert res.unmatched[0].quantity == pytest.approx(2)


def test_same_timestamp_buy_matches_before_sell():
    res = match_lots([_t("sell", 1, 12, "2025-01-01T10:00"), _t("buy", 1, 10, "2025-01-01T10:00")])
    assert len(res.closed) == 1
    assert res.unmatched == []


def test_symbols_and_brokers_do_not_share_lots():
    other = TradeInput("moomoo", "0001", "AAA", "USD", datetime(2025, 1, 1), 5, "buy", -50, 0)
    res = match_lots([other, _t("sell", 5, 20, "2025-02-01T10:00")])
    assert res.closed == []
    assert len(res.unmatched) == 1


def test_moomoo_style_positive_quantity_sells():
    buy = TradeInput("moomoo", "1", "X", "USD", datetime(2025, 1, 1), 2, "buy", -100, -1)
    sell = TradeInput("moomoo", "1", "X", "USD", datetime(2025, 1, 5), 2, "sell", 120, -1)
    (lot,) = match_lots([buy, sell]).closed
    assert lot.gain == pytest.approx(120 - 1 - 101)


def test_parse_split_ratio():
    assert parse_split_ratio("IBKR(US45841N1072) Split 4 for 1 (IBKR, X, US45841N1072)") == 4
    assert parse_split_ratio("ABC(US0000000000) Split 1 for 10 (ABC, X)") == pytest.approx(0.1)
    assert parse_split_ratio("ABC Merged(Acquisition) with XYZ") is None


def test_forward_split_rescales_open_lots_and_keeps_total_cost():
    buy = _t("buy", 10, 100, "2025-01-02T10:00")  # $1000 total
    sell = _t("sell", 40, 30, "2025-08-01T10:00")  # 40 post-split shares at $30 = $1200
    res = match_lots([buy, sell], [Split("U1", "AAA", date(2025, 6, 17), 4)])
    (lot,) = res.closed
    assert lot.quantity == pytest.approx(40)
    assert lot.cost == pytest.approx(1000)
    assert lot.gain == pytest.approx(200)
    assert res.unmatched == []


def test_without_the_split_the_same_sell_over_runs_the_lot():
    res = match_lots(
        [_t("buy", 10, 100, "2025-01-02T10:00"), _t("sell", 40, 30, "2025-08-01T10:00")]
    )
    assert res.unmatched and res.unmatched[0].quantity == pytest.approx(30)


def test_reverse_split_and_partial_sell():
    buy = _t("buy", 100, 2, "2024-01-02T10:00")  # $200
    sell = _t("sell", 4, 25, "2024-09-01T10:00")  # after 1-for-10: 10 shares left, sell 4
    res = match_lots([buy, sell], [Split("U1", "AAA", date(2024, 6, 1), 0.1)])
    (lot,) = res.closed
    assert lot.cost == pytest.approx(80)  # 4 of 10 shares x $20 each
    assert lot.gain == pytest.approx(20)


def test_trade_on_the_effective_day_counts_as_post_split_and_later_buys_are_not_rescaled():
    pre = _t("buy", 1, 100, "2025-06-01T10:00")
    on_day = _t("buy", 4, 25, "2025-06-17T10:00")  # already post-split priced
    sell = _t("sell", 8, 30, "2025-07-01T10:00")
    res = match_lots([pre, on_day, sell], [Split("U1", "AAA", date(2025, 6, 17), 4)])
    assert res.unmatched == []
    assert sum(c.cost for c in res.closed) == pytest.approx(100 + 100)
    assert sum(c.quantity for c in res.closed) == pytest.approx(8)


def test_split_for_another_account_or_symbol_is_ignored():
    buy = _t("buy", 10, 100, "2025-01-02T10:00")
    sell = _t("sell", 10, 110, "2025-08-01T10:00")
    res = match_lots(
        [buy, sell],
        [Split("OTHER", "AAA", date(2025, 6, 1), 4), Split("U1", "ZZZ", date(2025, 6, 1), 4)],
    )
    assert res.closed[0].cost == pytest.approx(1000)
