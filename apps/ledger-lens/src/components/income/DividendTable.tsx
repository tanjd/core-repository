"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { SymbolLink } from "@/components/shared/SymbolLink";
import type { DividendItem } from "@/lib/types";
import { fmtCurrency, fmtDate } from "@/lib/formatters";

export function DividendTable({ dividends }: { dividends: DividendItem[] }) {
  const columns: Column<DividendItem>[] = [
    {
      id: "date",
      header: "Date",
      value: (d) => d.pay_date,
      cell: (d) => (
        <span className="text-muted-foreground">{fmtDate(d.pay_date)}</span>
      ),
    },
    {
      id: "symbol",
      header: "Symbol",
      value: (d) => d.symbol,
      cell: (d) => <SymbolLink symbol={d.symbol} />,
    },
    {
      id: "type",
      header: "Type",
      value: (d) => d.dividend_type,
      cell: (d) => (
        <span className="text-muted-foreground">{d.dividend_type}</span>
      ),
    },
    {
      id: "rate",
      header: "Per Share",
      align: "right",
      value: (d) => d.per_share_rate,
      cell: (d) => fmtCurrency(d.per_share_rate, d.currency),
    },
    {
      id: "gross",
      header: "Gross Amount",
      align: "right",
      value: (d) => d.gross_amount,
      cell: (d) => fmtCurrency(d.gross_amount, d.currency),
    },
  ];
  return (
    <DataTable
      label="Dividends"
      rows={dividends}
      columns={columns}
      rowKey={(_, i) => String(i)}
      searchText={(d) => d.symbol}
      searchPlaceholder="Search symbol…"
      defaultSort={{ id: "date", dir: "desc" }}
      csvName="dividends"
      emptyMessage="No dividends recorded."
    />
  );
}
