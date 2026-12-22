"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { SymbolLink } from "@/components/shared/SymbolLink";
import type { WithholdingTaxItem } from "@/lib/types";
import { fmtCurrency, fmtDate } from "@/lib/formatters";

export function WithholdingTaxTable({
  items,
}: {
  items: WithholdingTaxItem[];
}) {
  const columns: Column<WithholdingTaxItem>[] = [
    {
      id: "date",
      header: "Date",
      value: (t) => t.tax_date,
      cell: (t) => (
        <span className="text-muted-foreground">{fmtDate(t.tax_date)}</span>
      ),
    },
    {
      id: "symbol",
      header: "Symbol",
      value: (t) => t.symbol,
      cell: (t) => <SymbolLink symbol={t.symbol} />,
    },
    {
      id: "currency",
      header: "Currency",
      value: (t) => t.currency,
      cell: (t) => <span className="text-muted-foreground">{t.currency}</span>,
    },
    // A cost, not a loss — amber rather than the red reserved for losses.
    {
      id: "amount",
      header: "Amount",
      align: "right",
      value: (t) => t.amount,
      cell: (t) => (
        <span className="text-amber-600 dark:text-amber-400">
          {fmtCurrency(t.amount, t.currency)}
        </span>
      ),
    },
  ];
  return (
    <DataTable
      label="Withholding tax"
      rows={items}
      columns={columns}
      rowKey={(_, i) => String(i)}
      searchText={(t) => t.symbol}
      defaultSort={{ id: "date", dir: "desc" }}
      csvName="withholding-tax"
      emptyMessage="No withholding tax recorded."
    />
  );
}
