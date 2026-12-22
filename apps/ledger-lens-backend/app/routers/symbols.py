"""GET /api/symbols, /api/symbols/{symbol} — one place for everything about a ticker."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.database import get_session
from app.models.api import (
    DividendItem,
    SymbolDetail,
    SymbolPositionItem,
    TradeItem,
)
from app.models.db import Dividend, Position, Statement, Trade, WithholdingTax
from app.routers.tax import _lot_item, _stock_trade_inputs
from app.services.lots import match_lots

router = APIRouter()


@router.get("/symbols", response_model=list[str])
def list_symbols(session: Session = Depends(get_session)) -> list[str]:
    """Every ticker that appears in any position, stock trade or dividend."""
    found: set[str] = set()
    found.update(session.exec(select(Position.symbol).distinct()).all())
    found.update(
        session.exec(select(Trade.symbol).where(Trade.asset_category == "Stocks").distinct()).all()
    )
    found.update(session.exec(select(Dividend.symbol).distinct()).all())
    return sorted(s for s in found if s)


def _codes(raw: str) -> list[str]:
    try:
        v = json.loads(raw)
        return v if isinstance(v, list) else []
    except ValueError, TypeError:
        return []


@router.get("/symbols/{symbol}", response_model=SymbolDetail)
def get_symbol(
    symbol: str,
    broker: str | None = None,
    session: Session = Depends(get_session),
) -> SymbolDetail:
    stmt_q = select(Statement)
    if broker:
        stmt_q = stmt_q.where(Statement.broker == broker)
    stmts = {s.id: s for s in session.exec(stmt_q).all()}
    ids = list(stmts)

    positions = session.exec(
        select(Position)
        .where(Position.symbol == symbol, Position.statement_id.in_(ids))  # type: ignore
        .order_by(Position.year)  # type: ignore
    ).all()
    trades = session.exec(
        select(Trade)
        .where(
            Trade.symbol == symbol,
            Trade.asset_category == "Stocks",
            Trade.statement_id.in_(ids),  # type: ignore
        )
        .order_by(Trade.trade_date)  # type: ignore
    ).all()
    dividends = session.exec(
        select(Dividend)
        .where(Dividend.symbol == symbol, Dividend.statement_id.in_(ids))  # type: ignore
        .order_by(Dividend.pay_date)  # type: ignore
    ).all()
    withheld = session.exec(
        select(WithholdingTax).where(
            WithholdingTax.symbol == symbol,
            WithholdingTax.statement_id.in_(ids),  # type: ignore
        )
    ).all()

    if not (positions or trades or dividends):
        raise HTTPException(status_code=404, detail=f"No data found for {symbol}")

    lots = [
        _lot_item(c)
        for c in match_lots(
            [t for t in _stock_trade_inputs(session, broker) if t.symbol == symbol]
        ).closed
    ]
    description = next((p.description for p in reversed(positions) if p.description), "")

    return SymbolDetail(
        symbol=symbol,
        description=description,
        positions=[
            SymbolPositionItem(
                year=p.year,
                broker=stmts[p.statement_id].broker,
                currency=p.currency,
                quantity=p.quantity,
                cost_basis=p.cost_basis,
                current_value=p.current_value,
                unrealized_pnl=p.unrealized_pnl,
            )
            for p in positions
        ],
        trades=[
            TradeItem(
                id=t.id or 0,
                trade_date=t.trade_date,
                symbol=t.symbol,
                currency=t.currency,
                quantity=t.quantity,
                trade_price=t.trade_price,
                proceeds=t.proceeds,
                commission=t.commission,
                basis=t.basis,
                realized_pnl=t.realized_pnl,
                mtm_pnl=t.mtm_pnl,
                codes=_codes(t.codes),
                direction=t.direction,
                broker=stmts[t.statement_id].broker,
            )
            for t in trades
        ],
        dividends=[
            DividendItem(
                pay_date=d.pay_date,
                currency=d.currency,
                symbol=d.symbol,
                isin=d.isin,
                per_share_rate=d.per_share_rate,
                gross_amount=d.gross_amount,
                dividend_type=d.dividend_type,
            )
            for d in dividends
        ],
        withholding_total=-sum(t.amount for t in withheld),
        lots=lots,
    )
