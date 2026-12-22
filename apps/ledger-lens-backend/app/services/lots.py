"""FIFO lot matching over ingested stock trades.

Brokers only report realized P&L for IBKR (and only per statement year), and never as
individual lots.  This module rebuilds closed lots from the raw trade rows so every broker
gets the same view: which buy lots a sell closed, the gain on each, and whether the holding
period crossed one year.

Limitations (surfaced as ``warnings`` rather than guessed at):
- Lots opened before the first imported statement are unknown, so a sell with no lot left to
  match is reported as unmatched quantity instead of producing a bogus gain.
- Short selling is not modelled (a sell with no open lot is "unmatched", not a short).
- Splits / corporate actions are not applied; a post-split sell can over-run the pre-split lot.
"""

from __future__ import annotations

from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import date, datetime

LONG_TERM_DAYS = 365
_EPS = 1e-9


@dataclass(frozen=True)
class TradeInput:
    """The minimal slice of a Trade row (+ its statement) that lot matching needs."""

    broker: str
    account_id: str
    symbol: str
    currency: str
    trade_date: datetime
    quantity: float  # signed (IBKR) or always positive (moomoo) — direction decides
    direction: str  # "buy" | "sell"
    proceeds: float
    commission: float
    broker_realized_pnl: float = 0.0


@dataclass
class ClosedLot:
    broker: str
    account_id: str
    symbol: str
    currency: str
    open_date: date
    close_date: date
    quantity: float
    cost: float
    proceeds: float  # net of the sell-side commission share

    @property
    def gain(self) -> float:
        return self.proceeds - self.cost

    @property
    def holding_days(self) -> int:
        return (self.close_date - self.open_date).days

    @property
    def term(self) -> str:
        return "long" if self.holding_days > LONG_TERM_DAYS else "short"


@dataclass
class Unmatched:
    broker: str
    account_id: str
    symbol: str
    currency: str
    quantity: float
    first_date: date


@dataclass
class _Lot:
    open_date: date
    quantity: float
    unit_cost: float  # includes the buy-side commission share


@dataclass
class LotResult:
    closed: list[ClosedLot]
    unmatched: list[Unmatched]


def match_lots(trades: list[TradeInput]) -> LotResult:
    """Run FIFO matching per (broker, account, symbol, currency), oldest trade first."""
    groups: dict[tuple[str, str, str, str], list[TradeInput]] = defaultdict(list)
    for t in trades:
        groups[(t.broker, t.account_id, t.symbol, t.currency)].append(t)

    closed: list[ClosedLot] = []
    unmatched: list[Unmatched] = []

    for (broker, account_id, symbol, currency), group in groups.items():
        # Buys sort before sells on the same timestamp so same-second round trips still match.
        group.sort(key=lambda t: (t.trade_date, 0 if t.direction == "buy" else 1))
        lots: deque[_Lot] = deque()
        gap_qty = 0.0
        gap_first: date | None = None

        for t in group:
            qty = abs(t.quantity)
            if qty < _EPS:
                continue
            fee = abs(t.commission)
            if t.direction == "buy":
                total_cost = abs(t.proceeds) + fee
                lots.append(_Lot(t.trade_date.date(), qty, total_cost / qty))
                continue

            net_proceeds = abs(t.proceeds) - fee
            remaining = qty
            while remaining > _EPS and lots:
                lot = lots[0]
                take = min(lot.quantity, remaining)
                share = take / qty
                closed.append(
                    ClosedLot(
                        broker=broker,
                        account_id=account_id,
                        symbol=symbol,
                        currency=currency,
                        open_date=lot.open_date,
                        close_date=t.trade_date.date(),
                        quantity=take,
                        cost=take * lot.unit_cost,
                        proceeds=net_proceeds * share,
                    )
                )
                lot.quantity -= take
                remaining -= take
                if lot.quantity <= _EPS:
                    lots.popleft()
            if remaining > _EPS:
                gap_qty += remaining
                gap_first = gap_first or t.trade_date.date()

        if gap_qty > _EPS and gap_first is not None:
            unmatched.append(Unmatched(broker, account_id, symbol, currency, gap_qty, gap_first))

    closed.sort(key=lambda c: (c.close_date, c.symbol))
    return LotResult(closed=closed, unmatched=unmatched)
