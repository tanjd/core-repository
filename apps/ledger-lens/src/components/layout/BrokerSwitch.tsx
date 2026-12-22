"use client";

import { useBroker } from "@/context/BrokerContext";
import { cn } from "@/lib/utils";
import { BROKER_LABELS } from "./nav-config";

const DOT: Record<string, string> = {
  ibkr: "bg-blue-500",
  moomoo: "bg-orange-500",
};

/** All · IBKR · Moomoo — only rendered when more than one broker has data. */
export function BrokerSwitch() {
  const { brokerList, selectedBroker, setSelectedBroker } = useBroker();
  if (brokerList.length < 2) return null;

  const options: (string | null)[] = [null, ...brokerList];
  return (
    <div
      role="radiogroup"
      aria-label="Broker"
      className="inline-flex rounded-md border bg-muted/40 p-0.5"
    >
      {options.map((b) => {
        const active = b === selectedBroker;
        return (
          <button
            key={b ?? "all"}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setSelectedBroker(b)}
            className={cn(
              "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {b && (
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  DOT[b] ?? "bg-muted-foreground",
                )}
              />
            )}
            {b ? (BROKER_LABELS[b] ?? b) : "All"}
          </button>
        );
      })}
    </div>
  );
}
