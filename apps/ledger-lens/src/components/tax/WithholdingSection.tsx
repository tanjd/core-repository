import { KpiCard } from "@/components/overview/KpiCard";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SymbolLink } from "@/components/shared/SymbolLink";
import { fmtCurrency, fmtPctPlain } from "@/lib/formatters";
import type { WithholdingResponse, WithholdingSymbolItem } from "@/lib/types";

const COLUMNS: Column<WithholdingSymbolItem>[] = [
  {
    id: "symbol",
    header: "Symbol",
    value: (r) => r.symbol,
    cell: (r) => <SymbolLink symbol={r.symbol} />,
  },
  {
    id: "gross",
    header: "Gross dividends",
    align: "right",
    value: (r) => r.gross_dividends,
    cell: (r) => fmtCurrency(r.gross_dividends, r.currency),
  },
  {
    id: "withheld",
    header: "Tax withheld",
    align: "right",
    value: (r) => r.tax_withheld,
    cell: (r) => fmtCurrency(r.tax_withheld, r.currency),
  },
  {
    id: "rate",
    header: "Effective rate",
    align: "right",
    value: (r) => (r.gross_dividends > 0 ? r.effective_rate_pct : null),
    cell: (r) =>
      r.gross_dividends > 0 ? fmtPctPlain(r.effective_rate_pct, 1) : "—",
  },
  {
    id: "excess",
    header: "Above 15%",
    align: "right",
    value: (r) => r.excess_over_15pct,
    cell: (r) => fmtCurrency(r.excess_over_15pct, r.currency),
  },
];

export function WithholdingSection({ data }: { data: WithholdingResponse }) {
  if (data.by_symbol.length === 0) {
    return (
      <p className="py-4 text-sm text-muted-foreground">
        No dividends or withholding tax recorded.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {data.summaries.map((s) => (
        <div key={s.currency} className="grid gap-4 sm:grid-cols-3">
          <KpiCard
            title="Gross dividends"
            value={fmtCurrency(s.gross_dividends, s.currency)}
          />
          <KpiCard
            title="Tax withheld"
            value={fmtCurrency(s.tax_withheld, s.currency)}
            valueClass="text-amber-600 dark:text-amber-400"
            subtitle={`${fmtPctPlain(s.effective_rate_pct, 1)} effective rate`}
          />
          <KpiCard
            title="Above a 15% rate"
            value={fmtCurrency(s.excess_over_15pct, s.currency)}
            subtitle="Withheld beyond a 15% treaty rate"
          />
        </div>
      ))}

      <DataTable
        label="Withholding by symbol"
        rows={data.by_symbol}
        columns={COLUMNS}
        rowKey={(r) => `${r.symbol}-${r.currency}`}
        searchText={(r) => r.symbol}
        searchPlaceholder="Search symbol…"
        defaultSort={{ id: "withheld", dir: "desc" }}
        csvName="withholding-by-symbol"
      />
      <p className="text-xs text-muted-foreground">
        Tax is matched to dividends by payment date within the selected year, so
        prior-year carry-overs and reversals can make a single year&apos;s rate
        look off. US-listed stocks are typically withheld at 30% without a
        treaty; many Ireland-domiciled ETFs are 15%.
      </p>
    </div>
  );
}
