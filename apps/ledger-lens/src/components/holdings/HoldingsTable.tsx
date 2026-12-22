"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { Provenance, brokerProvenance } from "@/components/shared/Provenance";
import { SymbolLink } from "@/components/shared/SymbolLink";
import { Trend } from "@/components/shared/Trend";
import type { PositionItem } from "@/lib/types";
import { fmtUsd, fmtQty } from "@/lib/formatters";

interface Props {
  positions: PositionItem[];
}

const pct = (p: PositionItem) =>
  p.cost_basis !== 0 ? (p.unrealized_pnl / p.cost_basis) * 100 : 0;

export function HoldingsTable({ positions }: Props) {
  const multibroker = new Set(positions.map((p) => p.broker)).size > 1;
  const sum = (f: (p: PositionItem) => number) =>
    positions.reduce((s, p) => s + f(p), 0);
  const totalPnl = sum((p) => p.unrealized_pnl);

  const columns: Column<PositionItem>[] = [
    {
      id: "symbol",
      header: "Symbol",
      value: (p) => p.symbol,
      cell: (p) => (
        <span className="inline-flex items-center gap-2">
          <SymbolLink symbol={p.symbol} />
          {multibroker && p.broker !== "combined" && (
            <Provenance kind={brokerProvenance(p.broker)} />
          )}
        </span>
      ),
      footer: "Total",
    },
    {
      id: "description",
      header: "Description",
      value: (p) => p.description,
      cell: (p) => (
        <span className="text-muted-foreground">{p.description}</span>
      ),
    },
    {
      id: "quantity",
      header: "Qty",
      align: "right",
      value: (p) => p.quantity,
      cell: (p) => fmtQty(p.quantity),
    },
    {
      id: "cost_price",
      header: "Avg Cost",
      align: "right",
      value: (p) => p.cost_price,
      cell: (p) => fmtUsd(p.cost_price),
    },
    {
      id: "close_price",
      header: "Close",
      align: "right",
      value: (p) => p.close_price,
      cell: (p) => fmtUsd(p.close_price),
    },
    {
      id: "current_value",
      header: "Market Value",
      align: "right",
      value: (p) => p.current_value,
      cell: (p) => fmtUsd(p.current_value),
      footer: fmtUsd(sum((p) => p.current_value)),
    },
    {
      id: "unrealized_pnl",
      header: "Unrealized P&L",
      align: "right",
      value: (p) => p.unrealized_pnl,
      cell: (p) => (
        <Trend value={p.unrealized_pnl}>
          {fmtUsd(p.unrealized_pnl)}
          <span className="ml-1 text-xs">
            ({pct(p) >= 0 ? "+" : ""}
            {pct(p).toFixed(1)}%)
          </span>
        </Trend>
      ),
      footer: <Trend value={totalPnl}>{fmtUsd(totalPnl)}</Trend>,
    },
  ];

  return (
    <DataTable
      label="Holdings"
      rows={positions}
      columns={columns}
      rowKey={(p) => `${p.broker}-${p.symbol}`}
      searchText={(p) => `${p.symbol} ${p.description}`}
      searchPlaceholder="Search symbol or name…"
      defaultSort={{ id: "current_value", dir: "desc" }}
      csvName="holdings"
      emptyMessage="No open positions."
    />
  );
}
