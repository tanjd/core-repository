"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { Trend } from "@/components/shared/Trend";
import type { DepositItem } from "@/lib/types";
import { fmtCurrency, fmtDate } from "@/lib/formatters";

interface Row {
  d: DepositItem;
  runningTotal: number;
}

function buildRows(deposits: DepositItem[]): Row[] {
  let running = 0;
  return deposits.map((d) => {
    running += d.amount;
    return { d, runningTotal: running };
  });
}

const COLUMNS: Column<Row>[] = [
  {
    id: "date",
    header: "Date",
    value: (r) => r.d.settle_date,
    cell: (r) => (
      <span className="text-muted-foreground">{fmtDate(r.d.settle_date)}</span>
    ),
  },
  {
    id: "currency",
    header: "Currency",
    value: (r) => r.d.currency,
    cell: (r) => r.d.currency,
  },
  {
    id: "description",
    header: "Description",
    value: (r) => r.d.description,
    cell: (r) => (
      <span className="text-muted-foreground">{r.d.description}</span>
    ),
  },
  {
    id: "amount",
    header: "Amount",
    align: "right",
    value: (r) => r.d.amount,
    cell: (r) => (
      <Trend value={r.d.amount}>{fmtCurrency(r.d.amount, r.d.currency)}</Trend>
    ),
  },
  {
    id: "running",
    header: "Running Total",
    align: "right",
    value: (r) => r.runningTotal,
    cell: (r) => (
      <span className="text-muted-foreground">
        {fmtCurrency(r.runningTotal, r.d.currency)}
      </span>
    ),
  },
];

export function DepositsTable({ deposits }: { deposits: DepositItem[] }) {
  return (
    <DataTable
      label="Deposits and withdrawals"
      rows={buildRows(deposits)}
      columns={COLUMNS}
      rowKey={(_, i) => String(i)}
      searchText={(r) => r.d.description}
      searchPlaceholder="Search description…"
      defaultSort={{ id: "date", dir: "desc" }}
      csvName="deposits"
      emptyMessage="No deposits or withdrawals."
    />
  );
}
