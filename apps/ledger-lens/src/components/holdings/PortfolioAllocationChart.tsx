"use client";

import { ExposureBars } from "@/components/risk/ExposureBars";
import type { PositionItem } from "@/lib/types";

interface Props {
  positions: PositionItem[];
  title?: string;
}

const TOP_N = 10;

/** Sorted bars rather than a pie: lengths compare far more accurately than angles. */
export function PortfolioAllocationChart({
  positions,
  title = "Portfolio Allocation",
}: Props) {
  // Merge same-symbol positions (e.g. same stock held in multiple brokers)
  const bySymbol = new Map<string, number>();
  for (const p of positions) {
    if (p.current_value > 0) {
      bySymbol.set(p.symbol, (bySymbol.get(p.symbol) ?? 0) + p.current_value);
    }
  }
  const sorted = [...bySymbol.entries()].sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((s, [, v]) => s + v, 0);
  if (total === 0) return null;

  const head = sorted.slice(0, TOP_N);
  const tail = sorted.slice(TOP_N);
  const items = head.map(([label, value]) => ({
    label,
    value,
    weight_pct: (value / total) * 100,
  }));
  if (tail.length > 0) {
    const value = tail.reduce((s, [, v]) => s + v, 0);
    items.push({
      label: `Other (${tail.length})`,
      value,
      weight_pct: (value / total) * 100,
    });
  }
  return <ExposureBars title={title} items={items} currency="USD" />;
}
