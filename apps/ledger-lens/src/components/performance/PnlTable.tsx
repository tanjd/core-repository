"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { SymbolLink } from "@/components/shared/SymbolLink";
import { Trend } from "@/components/shared/Trend";
import type { PnlItem, PnlSummary } from "@/lib/types";
import { fmtUsd } from "@/lib/formatters";

interface Props {
  records: PnlItem[];
  summary: PnlSummary;
}

const st = (r: PnlItem) => r.realized_st_profit + r.realized_st_loss;
const lt = (r: PnlItem) => r.realized_lt_profit + r.realized_lt_loss;

export function PnlTable({ records, summary }: Props) {
  const columns: Column<PnlItem>[] = [
    {
      id: "symbol",
      header: "Symbol",
      value: (r) => r.symbol,
      cell: (r) => <SymbolLink symbol={r.symbol} />,
      footer: "Total",
    },
    {
      id: "category",
      header: "Category",
      value: (r) => r.asset_category,
      cell: (r) => (
        <span className="text-muted-foreground">{r.asset_category}</span>
      ),
    },
    {
      id: "st",
      header: "ST Realized",
      align: "right",
      value: st,
      cell: (r) => <Trend value={st(r)}>{fmtUsd(st(r))}</Trend>,
      footer: (
        <Trend value={summary.realized_st}>{fmtUsd(summary.realized_st)}</Trend>
      ),
    },
    {
      id: "lt",
      header: "LT Realized",
      align: "right",
      value: lt,
      cell: (r) => <Trend value={lt(r)}>{fmtUsd(lt(r))}</Trend>,
      footer: (
        <Trend value={summary.realized_lt}>{fmtUsd(summary.realized_lt)}</Trend>
      ),
    },
    {
      id: "unrealized",
      header: "Unrealized",
      align: "right",
      value: (r) => r.unrealized_total,
      cell: (r) => (
        <Trend value={r.unrealized_total}>{fmtUsd(r.unrealized_total)}</Trend>
      ),
      footer: (
        <Trend value={summary.unrealized_total}>
          {fmtUsd(summary.unrealized_total)}
        </Trend>
      ),
    },
    {
      id: "total",
      header: "Total",
      align: "right",
      value: (r) => r.total,
      cell: (r) => <Trend value={r.total}>{fmtUsd(r.total)}</Trend>,
      footer: <Trend value={summary.total}>{fmtUsd(summary.total)}</Trend>,
    },
  ];
  return (
    <DataTable
      label="Statement P&L by symbol"
      rows={records}
      columns={columns}
      rowKey={(r) => r.symbol}
      searchText={(r) => r.symbol}
      searchPlaceholder="Search symbol…"
      defaultSort={{ id: "total", dir: "desc" }}
      csvName="statement-pnl"
      emptyMessage="No P&L records."
    />
  );
}
