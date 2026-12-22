"use client";

import { useYear } from "@/context/YearContext";
import { useBroker } from "@/context/BrokerContext";
import { useHoldings } from "@/hooks/useStatement";
import { HoldingsTable } from "@/components/holdings/HoldingsTable";
import { PortfolioAllocationChart } from "@/components/holdings/PortfolioAllocationChart";
import { UnrealizedPnlChart } from "@/components/holdings/UnrealizedPnlChart";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiErrorState } from "@/components/layout/ApiErrorState";
import { Provenance } from "@/components/shared/Provenance";
import type { PositionItem } from "@/lib/types";

function mergePositions(positions: PositionItem[]): PositionItem[] {
  const map = new Map<string, PositionItem>();
  for (const pos of positions) {
    const existing = map.get(pos.symbol);
    if (!existing) {
      map.set(pos.symbol, { ...pos, broker: "combined" });
    } else {
      const qty = existing.quantity + pos.quantity;
      const basis = existing.cost_basis + pos.cost_basis;
      map.set(pos.symbol, {
        ...existing,
        quantity: qty,
        cost_basis: basis,
        cost_price: qty > 0 ? basis / qty : 0,
        close_price: pos.close_price,
        current_value: existing.current_value + pos.current_value,
        unrealized_pnl: existing.unrealized_pnl + pos.unrealized_pnl,
      });
    }
  }
  return [...map.values()];
}

function PositionView({ positions }: { positions: PositionItem[] }) {
  return (
    <div className="space-y-4 pt-4">
      <div className="grid gap-4 md:grid-cols-2">
        <PortfolioAllocationChart positions={positions} />
        <UnrealizedPnlChart positions={positions} />
      </div>
      <HoldingsTable positions={positions} />
    </div>
  );
}

export default function HoldingsPage() {
  const { selectedYear } = useYear();
  const { selectedBroker } = useBroker();
  const { data, isLoading, error } = useHoldings(selectedYear);

  if (!selectedYear) {
    return (
      <p className="text-muted-foreground">Select a year to view holdings.</p>
    );
  }
  if (error) return <ApiErrorState error={error} />;
  if (isLoading || !data)
    return <Skeleton className="h-64 w-full rounded-lg" />;

  const inScope = selectedBroker
    ? data.positions.filter((p) => p.broker === selectedBroker)
    : data.positions;
  const brokers = [...new Set(inScope.map((p) => p.broker))];
  const blended = !selectedBroker && brokers.length > 1;
  // Across brokers, the same ticker is merged into one row.
  const positions = blended ? mergePositions(inScope) : inScope;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Holdings — {selectedYear}</h1>
      {blended && (
        <p
          role="note"
          className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground"
        >
          Same-ticker positions are merged across brokers. Includes Moomoo
          positions <Provenance kind="estimated" /> — pick a broker above to see
          them separately.
        </p>
      )}
      {positions.length === 0 ? (
        <p className="text-muted-foreground">
          No open positions for this selection.
        </p>
      ) : (
        <PositionView positions={positions} />
      )}
    </div>
  );
}
