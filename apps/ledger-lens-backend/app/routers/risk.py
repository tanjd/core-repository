"""GET /api/risk — concentration and exposure metrics for the open portfolio."""

from __future__ import annotations

from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.database import get_session
from app.models.api import ExposureItem, RiskPosition, RiskResponse
from app.models.db import Position, Statement

router = APIRouter()


def _pct(part: float, total: float) -> float:
    return part / total * 100 if total > 0 else 0.0


def _exposure(values: dict[str, float], total: float) -> list[ExposureItem]:
    return [
        ExposureItem(label=k, value=v, weight_pct=_pct(v, total))
        for k, v in sorted(values.items(), key=lambda kv: kv[1], reverse=True)
    ]


@router.get("/risk", response_model=RiskResponse)
def get_risk(
    year: int | None = None,
    broker: str | None = None,
    session: Session = Depends(get_session),
) -> RiskResponse:
    if year is None:
        latest = session.exec(select(Statement).order_by(Statement.year.desc())).first()  # type: ignore
        if latest is None:
            raise HTTPException(status_code=404, detail="No data found for the requested year")
        year = latest.year
    query = select(Statement).where(Statement.year == year)
    if broker:
        query = query.where(Statement.broker == broker)
    stmts = list(session.exec(query).all())
    if not stmts:
        raise HTTPException(status_code=404, detail="No data found for the requested year")

    stmt_broker = {s.id: s.broker for s in stmts}
    positions = [
        p
        for p in session.exec(
            select(Position).where(Position.statement_id.in_(list(stmt_broker)))  # type: ignore
        ).all()
        if p.current_value > 0
    ]
    total = sum(p.current_value for p in positions)

    by_symbol: dict[str, float] = defaultdict(float)
    brokers_per_symbol: dict[str, set[str]] = defaultdict(set)
    by_ccy: dict[str, float] = defaultdict(float)
    by_broker: dict[str, float] = defaultdict(float)
    for p in positions:
        by_symbol[p.symbol] += p.current_value
        brokers_per_symbol[p.symbol].add(stmt_broker[p.statement_id])
        by_ccy[p.currency] += p.current_value
        by_broker[stmt_broker[p.statement_id]] += p.current_value

    ranked = sorted(by_symbol.items(), key=lambda kv: kv[1], reverse=True)
    weights = [v / total for _, v in ranked] if total > 0 else []
    hhi = sum((w * 100) ** 2 for w in weights)

    # Only IBKR statements report a cash balance; moomoo's NAV is just the sum of its positions,
    # so including it would dilute the cash share toward a misleading 0%.
    nav_stmts = [s for s in stmts if s.broker == "ibkr" and s.nav_current > 0]
    nav_total = sum(s.nav_current for s in nav_stmts)
    cash = sum(s.nav_cash for s in nav_stmts)

    return RiskResponse(
        year=year,
        position_count=len(ranked),
        total_value=total,
        top1_pct=sum(weights[:1]) * 100,
        top5_pct=sum(weights[:5]) * 100,
        top10_pct=sum(weights[:10]) * 100,
        hhi=hhi,
        effective_positions=(1 / sum(w * w for w in weights)) if weights else 0.0,
        largest=[
            RiskPosition(
                symbol=sym,
                broker_count=len(brokers_per_symbol[sym]),
                value=v,
                weight_pct=_pct(v, total),
            )
            for sym, v in ranked[:10]
        ],
        currency_exposure=_exposure(by_ccy, total),
        broker_exposure=_exposure(by_broker, total),
        cash_value=cash,
        nav_total=nav_total,
        cash_pct=_pct(cash, nav_total) if nav_total > 0 else None,
        mixed_currency=len(by_ccy) > 1,
    )
