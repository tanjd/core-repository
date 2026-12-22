"use client";

import { Info } from "lucide-react";
import { useBroker } from "@/context/BrokerContext";
import { useYear } from "@/context/YearContext";
import { useBrokerInfo } from "@/hooks/useStatement";
import { fmtDate } from "@/lib/formatters";
import { BROKER_LABELS } from "./nav-config";

/**
 * Warns when the selected year is a partial year for any broker in scope. A year-to-date return
 * or total looks like a bad year next to full years, so say so up front.
 */
export function YtdBanner() {
  const { selectedYear } = useYear();
  const { selectedBroker } = useBroker();
  const { data: info } = useBrokerInfo();
  if (!selectedYear || !info) return null;

  const partial = info.filter((b) => {
    if (selectedBroker && b.broker !== selectedBroker) return false;
    if (!b.latest_period_end || Math.max(...b.years) !== selectedYear)
      return false;
    return b.latest_period_end < `${selectedYear}-12-31`;
  });
  if (partial.length === 0) return null;

  return (
    <div
      role="note"
      className="mb-4 flex items-start gap-2 rounded-md border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
      <p>
        <span className="font-medium">{selectedYear} is year-to-date</span> —{" "}
        {partial
          .map(
            (b) =>
              `${BROKER_LABELS[b.broker] ?? b.broker} data runs through ${fmtDate(b.latest_period_end!)}`,
          )
          .join("; ")}
        . Returns and totals aren&apos;t comparable with full years.
      </p>
    </div>
  );
}
