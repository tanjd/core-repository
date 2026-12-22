"use client";

import { AlertTriangle } from "lucide-react";
import { useYear } from "@/context/YearContext";
import { useBroker } from "@/context/BrokerContext";
import { useRisk } from "@/hooks/useStatement";
import { ExposureBars } from "@/components/risk/ExposureBars";
import { KpiCard } from "@/components/overview/KpiCard";
import { ApiErrorState } from "@/components/layout/ApiErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtPctPlain } from "@/lib/formatters";

export default function RiskPage() {
  const { selectedYear } = useYear();
  const { selectedBroker } = useBroker();
  const { data, isLoading, error } = useRisk(selectedYear, selectedBroker);

  if (!selectedYear) {
    return <p className="text-muted-foreground">Select a year to view risk.</p>;
  }
  if (error) return <ApiErrorState error={error} />;
  if (isLoading || !data)
    return <Skeleton className="h-64 w-full rounded-lg" />;

  const moomoo = data.broker_exposure.find((b) => b.label === "moomoo");
  const single = data.currency_exposure.length === 1;
  const ccy = single ? data.currency_exposure[0].label : undefined;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">
        Risk &amp; concentration — {data.year}
      </h1>

      {moomoo && data.broker_exposure.length > 1 && (
        <p
          role="note"
          className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground"
        >
          Includes Moomoo positions (approximate) —{" "}
          <span className="font-medium text-foreground">
            {fmtPctPlain(moomoo.weight_pct, 1)}
          </span>{" "}
          of the portfolio value shown here. Choose IBKR in the sidebar for an
          IBKR-only view.
        </p>
      )}

      {data.mixed_currency && (
        <div
          role="alert"
          className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          Positions are held in more than one currency and are not FX-converted,
          so weights are approximate.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Largest position"
          value={fmtPctPlain(data.top1_pct, 1)}
          subtitle={data.largest[0]?.symbol}
        />
        <KpiCard
          title="Top 5 positions"
          value={fmtPctPlain(data.top5_pct, 1)}
          subtitle={`of ${data.position_count} positions`}
        />
        <KpiCard
          title="Effective positions"
          value={data.effective_positions.toFixed(1)}
          subtitle={`HHI ${Math.round(data.hhi).toLocaleString()} — behaves like this many equal-sized holdings`}
        />
        <KpiCard
          title="Cash drag"
          value={data.cash_pct === null ? "—" : fmtPctPlain(data.cash_pct, 1)}
          subtitle={
            data.cash_pct === null
              ? "No broker with a cash balance in this selection"
              : "Cash as a share of NAV (IBKR)"
          }
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ExposureBars
          title="Top holdings"
          currency={ccy}
          items={data.largest.map((p) => ({
            label: p.broker_count > 1 ? `${p.symbol} (multi-broker)` : p.symbol,
            value: p.value,
            weight_pct: p.weight_pct,
          }))}
        />
        <div className="space-y-4">
          <ExposureBars
            title="Currency exposure"
            items={data.currency_exposure}
          />
          <ExposureBars title="Broker exposure" items={data.broker_exposure} />
        </div>
      </div>
    </div>
  );
}
