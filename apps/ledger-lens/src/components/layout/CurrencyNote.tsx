"use client";

import { Coins } from "lucide-react";
import { useCurrency } from "@/context/CurrencyContext";
import { fmtDate } from "@/lib/formatters";

/** Says exactly what a converted figure rests on, so it is never mistaken for a market quote. */
export function CurrencyNote() {
  const { currency, rate } = useCurrency();
  if (!rate) return null;
  return (
    <div
      role="note"
      className="mb-4 flex items-start gap-2 rounded-md border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-sm"
    >
      <Coins className="mt-0.5 h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
      <p>
        <span className="font-medium">USD amounts shown in {currency}</span> at
        1 USD = {rate.per_usd.toFixed(4)} {currency} ({rate.source},{" "}
        {fmtDate(rate.as_of)}). One rate for every period, not the rate on the
        day of each transaction. Amounts reported in another currency, and CSV
        exports, are not converted.
      </p>
    </div>
  );
}
