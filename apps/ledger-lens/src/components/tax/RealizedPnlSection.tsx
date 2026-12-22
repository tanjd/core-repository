"use client";

import { AlertTriangle } from "lucide-react";
import { KpiCard } from "@/components/overview/KpiCard";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SymbolLink } from "@/components/shared/SymbolLink";
import { Trend } from "@/components/shared/Trend";
import { fmtCurrency, fmtDate, fmtPctPlain, pnlColor } from "@/lib/formatters";
import type {
  RealizedLotItem,
  RealizedResponse,
  RealizedSymbolItem,
} from "@/lib/types";

interface Props {
  data: RealizedResponse;
  allYears: boolean;
}

const BROKER_LABELS: Record<string, string> = {
  ibkr: "IBKR",
  moomoo: "Moomoo",
};

/** Moomoo exports are approximate (partial fills, no realized P/L of their own). */
const APPROXIMATE_BROKERS = new Set(["moomoo"]);

function BrokerBlock({ data, allYears }: Props) {
  return (
    <div className="space-y-6">
      {data.summaries.map((s) => (
        <div key={s.currency} className="space-y-2">
          {data.summaries.length > 1 && (
            <h3 className="text-sm font-medium text-muted-foreground">
              {s.currency}
            </h3>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Net realized gain"
              value={fmtCurrency(s.gain, s.currency)}
              valueClass={pnlColor(s.gain)}
              trend={s.gain}
              subtitle={`${fmtCurrency(s.proceeds, s.currency)} proceeds on ${fmtCurrency(s.cost, s.currency)} cost`}
            />
            <KpiCard
              title="Short-term (≤ 1 year)"
              value={fmtCurrency(s.short_term_gain, s.currency)}
              valueClass={pnlColor(s.short_term_gain)}
              trend={s.short_term_gain}
            />
            <KpiCard
              title="Long-term (> 1 year)"
              value={fmtCurrency(s.long_term_gain, s.currency)}
              valueClass={pnlColor(s.long_term_gain)}
              trend={s.long_term_gain}
            />
            <KpiCard
              title="Win rate"
              value={fmtPctPlain(s.win_rate_pct, 0)}
              subtitle={`${s.winners} winning · ${s.losers} losing lots`}
            />
          </div>
        </div>
      ))}

      {allYears && data.by_year.length > 0 && (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Year</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead className="text-right">Realized gain</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.by_year.map((y) => (
                <TableRow key={`${y.year}-${y.currency}`}>
                  <TableCell>{y.year}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {y.currency}
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono ${pnlColor(y.gain)}`}
                  >
                    {fmtCurrency(y.gain, y.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div>
        <h3 className="mb-2 text-sm font-medium">By symbol</h3>
        <DataTable
          label="Realized gains by symbol"
          rows={data.by_symbol}
          columns={symbolColumns(data)}
          rowKey={(r) => `${r.symbol}-${r.currency}`}
          searchText={(r) => r.symbol}
          searchPlaceholder="Search symbol…"
          defaultSort={{ id: "gain", dir: "desc" }}
          csvName="realized-by-symbol"
          maxHeight="max-h-96"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Gains are FIFO-matched from imported trades, net of commissions.
          &ldquo;Broker reported&rdquo; is IBKR&apos;s own Realized P/L for the
          same sells; a difference usually means a lot opened before your first
          imported statement or a corporate action.
        </p>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-medium">Closed lots</h3>
        <DataTable
          label="Closed lots"
          rows={data.lots}
          columns={LOT_COLUMNS}
          rowKey={(_, i) => String(i)}
          searchText={(l) => l.symbol}
          searchPlaceholder="Search symbol…"
          defaultSort={{ id: "closed", dir: "desc" }}
          csvName="closed-lots"
        />
      </div>
    </div>
  );
}

function symbolColumns(data: RealizedResponse): Column<RealizedSymbolItem>[] {
  const only = data.summaries.length === 1 ? data.summaries[0] : null;
  return [
    {
      id: "symbol",
      header: "Symbol",
      value: (r) => r.symbol,
      cell: (r) => <SymbolLink symbol={r.symbol} />,
      footer: only ? "Total" : undefined,
    },
    {
      id: "qty",
      header: "Qty sold",
      align: "right",
      value: (r) => r.quantity,
      cell: (r) => r.quantity,
    },
    {
      id: "cost",
      header: "Cost",
      align: "right",
      value: (r) => r.cost,
      cell: (r) => fmtCurrency(r.cost, r.currency),
    },
    {
      id: "proceeds",
      header: "Proceeds",
      align: "right",
      value: (r) => r.proceeds,
      cell: (r) => fmtCurrency(r.proceeds, r.currency),
    },
    {
      id: "gain",
      header: "Gain",
      align: "right",
      value: (r) => r.gain,
      cell: (r) => (
        <Trend value={r.gain}>{fmtCurrency(r.gain, r.currency)}</Trend>
      ),
      footer: only ? (
        <Trend value={only.gain}>{fmtCurrency(only.gain, only.currency)}</Trend>
      ) : undefined,
    },
    {
      id: "short",
      header: "Short",
      align: "right",
      value: (r) => r.short_term_gain,
      cell: (r) => fmtCurrency(r.short_term_gain, r.currency),
    },
    {
      id: "long",
      header: "Long",
      align: "right",
      value: (r) => r.long_term_gain,
      cell: (r) => fmtCurrency(r.long_term_gain, r.currency),
    },
    {
      id: "reported",
      header: "Broker reported",
      align: "right",
      value: (r) => r.broker_reported,
      cell: (r) => (
        <span className="text-muted-foreground">
          {r.broker_reported === null
            ? "—"
            : fmtCurrency(r.broker_reported, r.currency)}
        </span>
      ),
    },
  ];
}

export const LOT_COLUMNS: Column<RealizedLotItem>[] = [
  {
    id: "symbol",
    header: "Symbol",
    value: (l) => l.symbol,
    cell: (l) => <SymbolLink symbol={l.symbol} />,
  },
  {
    id: "opened",
    header: "Opened",
    value: (l) => l.open_date,
    cell: (l) => (
      <span className="text-muted-foreground">{fmtDate(l.open_date)}</span>
    ),
  },
  {
    id: "closed",
    header: "Closed",
    value: (l) => l.close_date,
    cell: (l) => (
      <span className="text-muted-foreground">{fmtDate(l.close_date)}</span>
    ),
  },
  {
    id: "days",
    header: "Days",
    align: "right",
    value: (l) => l.holding_days,
    cell: (l) => l.holding_days,
  },
  {
    id: "term",
    header: "Term",
    value: (l) => l.term,
    cell: (l) => (
      <Badge variant={l.term === "long" ? "default" : "secondary"}>
        {l.term}
      </Badge>
    ),
  },
  {
    id: "qty",
    header: "Qty",
    align: "right",
    value: (l) => l.quantity,
    cell: (l) => l.quantity,
  },
  {
    id: "cost",
    header: "Cost",
    align: "right",
    value: (l) => l.cost,
    cell: (l) => fmtCurrency(l.cost, l.currency),
  },
  {
    id: "proceeds",
    header: "Proceeds",
    align: "right",
    value: (l) => l.proceeds,
    cell: (l) => fmtCurrency(l.proceeds, l.currency),
  },
  {
    id: "gain",
    header: "Gain",
    align: "right",
    value: (l) => l.gain,
    cell: (l) => (
      <Trend value={l.gain}>{fmtCurrency(l.gain, l.currency)}</Trend>
    ),
  },
];

/**
 * Brokers are never summed together: IBKR's statements are authoritative while Moomoo's exports
 * are rough, so each broker gets its own section and its approximate figures are labelled.
 */
export function RealizedPnlSection({ data, allYears }: Props) {
  const brokers = [
    ...new Set([
      ...data.summaries.map((s) => s.broker),
      ...data.by_symbol.map((s) => s.broker),
    ]),
  ].sort();

  if (brokers.length === 0 && data.warnings.length === 0) {
    return (
      <p className="py-4 text-sm text-muted-foreground">
        No closed lots{allYears ? "" : " in this year"}. Realized gains appear
        once a sell can be matched to an earlier buy.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      {data.warnings.length > 0 && (
        <div
          role="alert"
          className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <ul className="space-y-1">
            {data.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      {brokers.map((b) => {
        // Warnings are "<broker>: …" — a section with any is missing some sells' gains.
        const excluded = data.warnings.filter((w) => w.startsWith(`${b}: `));
        return (
          <section
            key={b}
            aria-label={`${BROKER_LABELS[b] ?? b} realized gains`}
          >
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-lg font-semibold">{BROKER_LABELS[b] ?? b}</h2>
              {APPROXIMATE_BROKERS.has(b) && (
                <Badge variant="secondary">estimated</Badge>
              )}
              {excluded.length > 0 && (
                <Badge
                  variant="outline"
                  className="border-amber-500/50 text-amber-600 dark:text-amber-400"
                >
                  partial
                </Badge>
              )}
            </div>
            {excluded.length > 0 && (
              <p className="mb-3 text-sm text-muted-foreground">
                {excluded.length} sell{excluded.length === 1 ? "" : "s"} could
                not be matched to a buy and{" "}
                {excluded.length === 1 ? "is" : "are"} left out, so the totals
                below are incomplete.
              </p>
            )}
            {APPROXIMATE_BROKERS.has(b) && (
              <p className="mb-3 text-sm text-muted-foreground">
                Moomoo exports are approximate and report no realized P/L of
                their own, so these figures are an estimate rebuilt from trade
                history. They are kept separate from IBKR.
              </p>
            )}
            <BrokerBlock
              allYears={allYears}
              data={{
                ...data,
                warnings: [],
                summaries: data.summaries.filter((s) => s.broker === b),
                by_year: data.by_year.filter((y) => y.broker === b),
                by_symbol: data.by_symbol.filter((s) => s.broker === b),
                lots: data.lots.filter((l) => l.broker === b),
              }}
            />
          </section>
        );
      })}
    </div>
  );
}
