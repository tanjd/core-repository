"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { SymbolLink } from "@/components/shared/SymbolLink";
import { Trend } from "@/components/shared/Trend";
import type { MtmItem } from "@/lib/types";
import { fmtQty, fmtUsd } from "@/lib/formatters";

const COLUMNS: Column<MtmItem>[] = [
  {
    id: "symbol",
    header: "Symbol",
    value: (m) => m.symbol,
    cell: (m) => <SymbolLink symbol={m.symbol} />,
  },
  {
    id: "pq",
    header: "Prior Qty",
    align: "right",
    value: (m) => m.prior_qty,
    cell: (m) => (
      <span className="text-muted-foreground">{fmtQty(m.prior_qty)}</span>
    ),
  },
  {
    id: "cq",
    header: "Current Qty",
    align: "right",
    value: (m) => m.current_qty,
    cell: (m) => fmtQty(m.current_qty),
  },
  {
    id: "pp",
    header: "Prior Price",
    align: "right",
    value: (m) => m.prior_price,
    cell: (m) => (
      <span className="text-muted-foreground">{fmtUsd(m.prior_price)}</span>
    ),
  },
  {
    id: "cp",
    header: "Current Price",
    align: "right",
    value: (m) => m.current_price,
    cell: (m) => fmtUsd(m.current_price),
  },
  {
    id: "mtm",
    header: "MTM Total",
    align: "right",
    value: (m) => m.mtm_total,
    cell: (m) => <Trend value={m.mtm_total}>{fmtUsd(m.mtm_total)}</Trend>,
  },
];

export function MtmTable({ items }: { items: MtmItem[] }) {
  return (
    <DataTable
      label="Mark-to-market"
      rows={items}
      columns={COLUMNS}
      rowKey={(m) => m.symbol}
      searchText={(m) => m.symbol}
      searchPlaceholder="Search symbol…"
      defaultSort={{ id: "mtm", dir: "desc" }}
      csvName="mark-to-market"
      emptyMessage="No MTM records."
    />
  );
}
