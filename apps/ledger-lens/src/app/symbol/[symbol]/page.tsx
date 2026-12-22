"use client";

import Link from "next/link";
import { use } from "react";
import { ArrowLeft } from "lucide-react";
import { useBroker } from "@/context/BrokerContext";
import { useSymbolDetail } from "@/hooks/useStatement";
import { KpiCard } from "@/components/overview/KpiCard";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Provenance, brokerProvenance } from "@/components/shared/Provenance";
import { Trend } from "@/components/shared/Trend";
import { LOT_COLUMNS } from "@/components/tax/RealizedPnlSection";
import { TradesTable } from "@/components/trades/TradesTable";
import { DividendTable } from "@/components/income/DividendTable";
import { ApiErrorState } from "@/components/layout/ApiErrorState";
import { BROKER_LABELS } from "@/components/layout/nav-config";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtCurrency, fmtQty, pnlColor } from "@/lib/formatters";
import type { SymbolPositionItem } from "@/lib/types";

const POSITION_COLUMNS: Column<SymbolPositionItem>[] = [
  { id: "year", header: "Year-end", value: (p) => p.year, cell: (p) => p.year },
  {
    id: "broker",
    header: "Broker",
    value: (p) => p.broker,
    cell: (p) => (
      <span className="inline-flex items-center gap-2">
        {BROKER_LABELS[p.broker] ?? p.broker}
        <Provenance kind={brokerProvenance(p.broker)} />
      </span>
    ),
  },
  {
    id: "qty",
    header: "Qty",
    align: "right",
    value: (p) => p.quantity,
    cell: (p) => fmtQty(p.quantity),
  },
  {
    id: "cost",
    header: "Cost basis",
    align: "right",
    value: (p) => p.cost_basis,
    cell: (p) => fmtCurrency(p.cost_basis, p.currency),
  },
  {
    id: "value",
    header: "Market value",
    align: "right",
    value: (p) => p.current_value,
    cell: (p) => fmtCurrency(p.current_value, p.currency),
  },
  {
    id: "pnl",
    header: "Unrealized P&L",
    align: "right",
    value: (p) => p.unrealized_pnl,
    cell: (p) => (
      <Trend value={p.unrealized_pnl}>
        {fmtCurrency(p.unrealized_pnl, p.currency)}
      </Trend>
    ),
  },
];

export default function SymbolPage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol: raw } = use(params);
  const symbol = decodeURIComponent(raw);
  const { selectedBroker, withBroker } = useBroker();
  const { data, error, isLoading } = useSymbolDetail(symbol, selectedBroker);

  if (error) return <ApiErrorState error={error} />;
  if (isLoading || !data)
    return <Skeleton className="h-64 w-full rounded-lg" />;

  const latestYear = Math.max(0, ...data.positions.map((p) => p.year));
  const open = data.positions.filter(
    (p) => p.year === latestYear && p.quantity > 0,
  );
  const ccy = data.positions[0]?.currency ?? data.trades[0]?.currency ?? "USD";
  const held = open.reduce((s, p) => s + p.quantity, 0);
  const value = open.reduce((s, p) => s + p.current_value, 0);
  const unrealized = open.reduce((s, p) => s + p.unrealized_pnl, 0);
  const realized = data.lots.reduce((s, l) => s + l.gain, 0);
  const grossDiv = data.dividends.reduce((s, d) => s + d.gross_amount, 0);
  const lotsEstimated = data.lots.some((l) => l.broker === "moomoo");

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={withBroker("/holdings")}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Holdings
        </Link>
        <h1 className="text-xl font-semibold">
          {data.symbol}
          {data.description && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {data.description}
            </span>
          )}
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title={`Position${latestYear ? ` · ${latestYear}` : ""}`}
          value={held > 0 ? `${fmtQty(held)} sh` : "Closed"}
          subtitle={held > 0 ? fmtCurrency(value, ccy) : "No open position"}
        />
        <KpiCard
          title="Unrealized P&L"
          value={fmtCurrency(unrealized, ccy)}
          valueClass={pnlColor(unrealized)}
          trend={unrealized}
        />
        <KpiCard
          title="Realized gain (FIFO)"
          value={fmtCurrency(realized, ccy)}
          valueClass={pnlColor(realized)}
          trend={realized}
          provenance={lotsEstimated ? "estimated" : "computed"}
        />
        <KpiCard
          title="Dividends"
          value={fmtCurrency(grossDiv, ccy)}
          subtitle={`${fmtCurrency(data.withholding_total, ccy)} withheld`}
          provenance="reported"
        />
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Year-end positions</h2>
        <DataTable
          label="Year-end positions"
          rows={data.positions}
          columns={POSITION_COLUMNS}
          rowKey={(p, i) => `${p.year}-${p.broker}-${i}`}
          defaultSort={{ id: "year", dir: "desc" }}
          csvName={`${symbol}-positions`}
        />
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Closed lots</h2>
        <DataTable
          label="Closed lots"
          rows={data.lots}
          columns={LOT_COLUMNS}
          rowKey={(_, i) => String(i)}
          defaultSort={{ id: "closed", dir: "desc" }}
          csvName={`${symbol}-lots`}
          emptyMessage="No closed lots for this symbol."
        />
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Trades</h2>
        <TradesTable trades={data.trades} />
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Dividends</h2>
        <DividendTable dividends={data.dividends} />
      </section>
    </div>
  );
}
