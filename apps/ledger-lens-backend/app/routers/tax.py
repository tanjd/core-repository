"""GET /api/realized, /api/withholding — tax-oriented reports."""

from __future__ import annotations

from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.database import get_session
from app.models.api import (
    RealizedLotItem,
    RealizedResponse,
    RealizedSummary,
    RealizedSymbolItem,
    RealizedYearItem,
    WithholdingResponse,
    WithholdingSummary,
    WithholdingSymbolItem,
)
from app.models.db import CorporateAction, Dividend, Statement, Trade, WithholdingTax
from app.services.lots import ClosedLot, Split, TradeInput, match_lots, parse_split_ratio

router = APIRouter()

_TREATY_RATE = 0.15


def _stock_trade_inputs(session: Session, broker: str | None) -> list[TradeInput]:
    query = (
        select(Trade, Statement)
        .join(Statement, Trade.statement_id == Statement.id)  # type: ignore
        .where(Trade.asset_category == "Stocks")
    )
    if broker:
        query = query.where(Statement.broker == broker)
    return [
        TradeInput(
            broker=s.broker,
            account_id=s.account_id,
            symbol=t.symbol,
            currency=t.currency,
            trade_date=t.trade_date,
            quantity=t.quantity,
            direction=t.direction,
            proceeds=t.proceeds,
            commission=t.commission,
            broker_realized_pnl=t.realized_pnl,
        )
        for t, s in session.exec(query).all()
    ]


def _splits(session: Session, broker: str | None) -> list[Split]:
    """Splits from IBKR's corporate-actions section (the only broker that reports them).

    Overlapping statements (e.g. two year-to-date files) repeat the same action, so dedupe.
    """
    if broker == "moomoo":
        return []
    rows = session.exec(
        select(CorporateAction, Statement).join(
            Statement,
            CorporateAction.statement_id == Statement.id,  # type: ignore
        )
    ).all()
    found: dict[tuple[str, str, object, float], Split] = {}
    for ca, st in rows:
        ratio = parse_split_ratio(ca.description)
        if ratio is not None and ratio != 1:
            found[(st.account_id, ca.symbol, ca.action_date, ratio)] = Split(
                st.account_id, ca.symbol, ca.action_date, ratio
            )
    return list(found.values())


@router.get("/realized", response_model=RealizedResponse)
def get_realized(
    year: int | None = None,
    broker: str | None = None,
    session: Session = Depends(get_session),
) -> RealizedResponse:
    # Matching always runs over the full history — a sell in 2025 may close a 2022 lot.
    trades = _stock_trade_inputs(session, broker)
    result = match_lots(trades, _splits(session, broker))
    all_years = sorted({c.close_date.year for c in result.closed})
    closed = [c for c in result.closed if year is None or c.close_date.year == year]

    broker_reported: dict[tuple[str, str], float] = defaultdict(float)
    reporting: set[tuple[str, str]] = set()
    for t in trades:
        if t.direction != "sell" or (year is not None and t.trade_date.year != year):
            continue
        if t.broker == "ibkr":
            key = (t.symbol, t.currency)
            broker_reported[key] += t.broker_realized_pnl
            reporting.add(key)

    return RealizedResponse(
        year=year,
        years=all_years,
        summaries=_summaries(closed),
        by_year=_by_year(result.closed),
        by_symbol=_by_symbol(closed, broker_reported, reporting),
        lots=[_lot_item(c) for c in closed],
        warnings=[
            f"{u.broker}: {u.quantity:g} {u.symbol} sold from {u.first_date} with no matching "
            "buy in the imported history (lot opened before the first statement, or a short) — "
            "excluded from realized P&L"
            for u in result.unmatched
            if year is None or u.first_date.year <= year
        ],
    )


def _lot_item(c: ClosedLot) -> RealizedLotItem:
    return RealizedLotItem(
        broker=c.broker,
        symbol=c.symbol,
        currency=c.currency,
        open_date=c.open_date,
        close_date=c.close_date,
        quantity=c.quantity,
        cost=c.cost,
        proceeds=c.proceeds,
        gain=c.gain,
        holding_days=c.holding_days,
        term=c.term,
    )


def _summaries(closed: list[ClosedLot]) -> list[RealizedSummary]:
    # Never blend brokers: moomoo exports are approximate, so its totals stay separate from IBKR's.
    groups: dict[tuple[str, str], list[ClosedLot]] = defaultdict(list)
    for c in closed:
        groups[(c.broker, c.currency)].append(c)
    out: list[RealizedSummary] = []
    for (brk, ccy), lots in sorted(groups.items()):
        winners = sum(1 for c in lots if c.gain > 0)
        losers = sum(1 for c in lots if c.gain < 0)
        decided = winners + losers
        out.append(
            RealizedSummary(
                broker=brk,
                currency=ccy,
                proceeds=sum(c.proceeds for c in lots),
                cost=sum(c.cost for c in lots),
                gain=sum(c.gain for c in lots),
                short_term_gain=sum(c.gain for c in lots if c.term == "short"),
                long_term_gain=sum(c.gain for c in lots if c.term == "long"),
                winners=winners,
                losers=losers,
                win_rate_pct=(winners / decided * 100) if decided else 0.0,
            )
        )
    return out


def _by_year(closed: list[ClosedLot]) -> list[RealizedYearItem]:
    totals: dict[tuple[int, str, str], float] = defaultdict(float)
    for c in closed:
        totals[(c.close_date.year, c.broker, c.currency)] += c.gain
    return [
        RealizedYearItem(year=y, broker=b, currency=ccy, gain=g)
        for (y, b, ccy), g in sorted(totals.items())
    ]


def _by_symbol(
    closed: list[ClosedLot],
    broker_reported: dict[tuple[str, str], float],
    reporting: set[tuple[str, str]],
) -> list[RealizedSymbolItem]:
    groups: dict[tuple[str, str, str], list[ClosedLot]] = defaultdict(list)
    for c in closed:
        groups[(c.broker, c.symbol, c.currency)].append(c)
    items = [
        RealizedSymbolItem(
            broker=brk,
            symbol=sym,
            currency=ccy,
            quantity=sum(c.quantity for c in lots),
            cost=sum(c.cost for c in lots),
            proceeds=sum(c.proceeds for c in lots),
            gain=sum(c.gain for c in lots),
            short_term_gain=sum(c.gain for c in lots if c.term == "short"),
            long_term_gain=sum(c.gain for c in lots if c.term == "long"),
            # Only IBKR reports its own realized P/L.
            broker_reported=(
                broker_reported[(sym, ccy)] if brk == "ibkr" and (sym, ccy) in reporting else None
            ),
        )
        for (brk, sym, ccy), lots in groups.items()
    ]
    return sorted(items, key=lambda i: (i.broker, -i.gain))


@router.get("/withholding", response_model=WithholdingResponse)
def get_withholding(
    year: int | None = None,
    broker: str | None = None,
    session: Session = Depends(get_session),
) -> WithholdingResponse:
    div_q = select(Dividend, Statement).join(Statement, Dividend.statement_id == Statement.id)  # type: ignore
    tax_q = select(WithholdingTax, Statement).join(  # type: ignore
        Statement,
        WithholdingTax.statement_id == Statement.id,  # type: ignore
    )
    if broker:
        div_q = div_q.where(Statement.broker == broker)
        tax_q = tax_q.where(Statement.broker == broker)

    gross: dict[tuple[str, str], float] = defaultdict(float)
    for d, _s in session.exec(div_q).all():
        if year is None or d.pay_date.year == year:
            gross[(d.symbol, d.currency)] += d.gross_amount

    withheld: dict[tuple[str, str], float] = defaultdict(float)
    for t, _s in session.exec(tax_q).all():
        if year is None or t.tax_date.year == year:
            # Stored negative (money out); reversals are positive.  Report as a positive cost.
            withheld[(t.symbol, t.currency)] += -t.amount

    items: list[WithholdingSymbolItem] = []
    for key in sorted(set(gross) | set(withheld)):
        g, w = gross.get(key, 0.0), withheld.get(key, 0.0)
        items.append(
            WithholdingSymbolItem(
                symbol=key[0],
                currency=key[1],
                gross_dividends=g,
                tax_withheld=w,
                effective_rate_pct=(w / g * 100) if g > 0 else 0.0,
                excess_over_15pct=max(0.0, w - g * _TREATY_RATE) if g > 0 else 0.0,
            )
        )
    items.sort(key=lambda i: i.tax_withheld, reverse=True)

    by_ccy: dict[str, list[WithholdingSymbolItem]] = defaultdict(list)
    for i in items:
        by_ccy[i.currency].append(i)
    summaries = []
    for ccy, rows in sorted(by_ccy.items()):
        g = sum(r.gross_dividends for r in rows)
        w = sum(r.tax_withheld for r in rows)
        summaries.append(
            WithholdingSummary(
                currency=ccy,
                gross_dividends=g,
                tax_withheld=w,
                effective_rate_pct=(w / g * 100) if g > 0 else 0.0,
                excess_over_15pct=sum(r.excess_over_15pct for r in rows),
            )
        )
    return WithholdingResponse(year=year, summaries=summaries, by_symbol=items)
