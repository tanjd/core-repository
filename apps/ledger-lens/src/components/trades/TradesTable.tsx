"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Provenance, brokerProvenance } from "@/components/shared/Provenance";
import { SymbolLink } from "@/components/shared/SymbolLink";
import { Trend } from "@/components/shared/Trend";
import type { TradeItem } from "@/lib/types";
import { fmtCurrency, fmtDate } from "@/lib/formatters";

const CODE_LABELS: Record<string, string> = {
  O: "Open",
  C: "Close",
  RI: "RI",
  FPA: "FPA",
  P: "Partial",
  Ca: "Cancel",
};

interface Props {
  trades: TradeItem[];
  currencyLabel?: string;
}

export function TradesTable({ trades, currencyLabel }: Props) {
  const multibroker = new Set(trades.map((t) => t.broker)).size > 1;

  const columns: Column<TradeItem>[] = [
    {
      id: "date",
      header: "Date",
      value: (t) => t.trade_date,
      cell: (t) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {fmtDate(t.trade_date)}
        </span>
      ),
    },
    {
      id: "symbol",
      header: "Symbol",
      value: (t) => t.symbol,
      cell: (t) => <SymbolLink symbol={t.symbol} />,
    },
    {
      id: "side",
      header: "Side",
      value: (t) => t.direction,
      cell: (t) => (
        <Badge variant="outline" className="text-xs">
          {t.direction === "buy" ? "Buy" : "Sell"}
        </Badge>
      ),
    },
    ...(multibroker
      ? [
          {
            id: "broker",
            header: "Source",
            value: (t: TradeItem) => t.broker,
            cell: (t: TradeItem) => (
              <Provenance kind={brokerProvenance(t.broker)} />
            ),
          },
        ]
      : []),
    ...(currencyLabel
      ? [
          {
            id: "currency",
            header: "Currency",
            value: (t: TradeItem) => t.currency,
            cell: (t: TradeItem) => t.currency,
          },
        ]
      : []),
    {
      id: "qty",
      header: "Qty",
      align: "right",
      value: (t) => Math.abs(t.quantity),
      cell: (t) =>
        `${t.direction === "buy" ? "+" : "−"}${Math.abs(t.quantity)}`,
    },
    {
      id: "price",
      header: "Price",
      align: "right",
      value: (t) => t.trade_price,
      cell: (t) => fmtCurrency(t.trade_price, t.currency),
    },
    {
      id: "proceeds",
      header: "Proceeds",
      align: "right",
      value: (t) => t.proceeds,
      cell: (t) => fmtCurrency(t.proceeds, t.currency),
    },
    {
      id: "commission",
      header: "Commission",
      align: "right",
      value: (t) => t.commission,
      cell: (t) => (
        <span className="text-muted-foreground">
          {fmtCurrency(t.commission, t.currency)}
        </span>
      ),
    },
    {
      id: "pnl",
      header: "Realized P&L",
      align: "right",
      value: (t) => t.realized_pnl,
      cell: (t) =>
        t.broker === "moomoo" ? (
          <span
            className="text-muted-foreground"
            title="Moomoo exports carry no realized P&L"
          >
            —
          </span>
        ) : (
          <Trend value={t.realized_pnl}>
            {fmtCurrency(t.realized_pnl, t.currency)}
          </Trend>
        ),
    },
    {
      id: "codes",
      header: "Codes",
      value: (t) => t.codes.join(" "),
      cell: (t) => (
        <span className="flex flex-wrap gap-1">
          {t.codes.map((c) => (
            <Badge key={c} variant="secondary" className="px-1 py-0 text-xs">
              {CODE_LABELS[c] ?? c}
            </Badge>
          ))}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      label="Trades"
      rows={trades}
      columns={columns}
      rowKey={(t) => String(t.id)}
      searchText={(t) => `${t.symbol} ${t.direction} ${t.broker}`}
      searchPlaceholder="Search symbol…"
      defaultSort={{ id: "date", dir: "desc" }}
      csvName="trades"
      emptyMessage="No trades found."
    />
  );
}
