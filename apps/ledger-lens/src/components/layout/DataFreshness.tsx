"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { useBroker } from "@/context/BrokerContext";
import {
  revalidateAll,
  useBrokerInfo,
  useUploadHistory,
} from "@/hooks/useStatement";
import { fmtDate } from "@/lib/formatters";
import { BROKER_LABELS } from "./nav-config";

function ago(iso: string): string {
  const mins = Math.max(
    0,
    Math.round((Date.now() - new Date(iso + "Z").getTime()) / 60000),
  );
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

/** "Data through 2 Mar 2026 · imported 5m ago" plus a refresh button — shown on every page. */
export function DataFreshness() {
  const { selectedBroker } = useBroker();
  const { data: info } = useBrokerInfo();
  const { data: logs } = useUploadHistory();
  const [spinning, setSpinning] = useState(false);

  const scoped = (info ?? []).filter(
    (b) =>
      (!selectedBroker || b.broker === selectedBroker) && b.latest_period_end,
  );
  if (scoped.length === 0) return null;

  // With several brokers the *oldest* "through" date is the honest one for combined views.
  const oldest = scoped.map((b) => b.latest_period_end!).sort()[0];
  const detail = scoped
    .map(
      (b) =>
        `${BROKER_LABELS[b.broker] ?? b.broker}: ${fmtDate(b.latest_period_end!)}`,
    )
    .join("\n");
  const lastImport = logs?.find((l) => l.status === "success")?.uploaded_at;

  return (
    <div className="flex items-center gap-1 text-xs text-muted-foreground">
      <span title={detail}>
        Data through {fmtDate(oldest)}
        {lastImport && ` · imported ${ago(lastImport)}`}
      </span>
      <button
        type="button"
        aria-label="Refresh data"
        title="Refresh data"
        className="rounded p-1 hover:bg-accent hover:text-accent-foreground"
        onClick={() => {
          setSpinning(true);
          revalidateAll();
          setTimeout(() => setSpinning(false), 800);
        }}
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${spinning ? "animate-spin" : ""}`}
        />
      </button>
    </div>
  );
}
