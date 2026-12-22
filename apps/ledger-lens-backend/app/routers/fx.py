"""GET /api/fx — exchange rates for the display-currency toggle.

Rates come only from IBKR's own Forex Balances section (the close price on a statement's last
day), never from a market-data feed, so every converted figure traces back to a statement. Only
currencies the account held a balance in appear; the newest statement wins per currency.
"""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.database import get_session
from app.models.api import FxRateItem, FxResponse
from app.models.db import FxRate, Statement

router = APIRouter()

SOURCE = "IBKR statement, Forex Balances"


@router.get("/fx", response_model=FxResponse)
def get_fx(session: Session = Depends(get_session)) -> FxResponse:
    rows = session.exec(
        select(FxRate, Statement)
        .join(Statement, FxRate.statement_id == Statement.id)  # type: ignore
        .where(Statement.broker == "ibkr")
    ).all()

    newest: dict[str, tuple[date, float]] = {}
    for rate, st in rows:
        as_of = st.period_end or date(st.year, 12, 31)
        if rate.currency not in newest or as_of > newest[rate.currency][0]:
            newest[rate.currency] = (as_of, rate.usd_per_unit)

    return FxResponse(
        base="USD",
        rates=[
            FxRateItem(currency=cur, per_usd=1 / usd_per_unit, as_of=as_of, source=SOURCE)
            for cur, (as_of, usd_per_unit) in sorted(newest.items())
        ],
    )
