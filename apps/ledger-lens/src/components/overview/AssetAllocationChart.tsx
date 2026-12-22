"use client";

import { ExposureBars } from "@/components/risk/ExposureBars";
import type { AssetAllocation } from "@/lib/types";

export function AssetAllocationChart({ data }: { data: AssetAllocation[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const items = [...data]
    .sort((a, b) => b.value - a.value)
    .map((d) => ({
      label: d.asset_class,
      value: d.value,
      weight_pct: total > 0 ? (d.value / total) * 100 : 0,
    }));
  return <ExposureBars title="Asset Allocation" items={items} currency="USD" />;
}
