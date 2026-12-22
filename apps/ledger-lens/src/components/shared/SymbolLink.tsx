"use client";

import Link from "next/link";
import { useBroker } from "@/context/BrokerContext";

/** A ticker that opens its drill-down page, keeping the current broker filter. */
export function SymbolLink({ symbol }: { symbol: string }) {
  const { withBroker } = useBroker();
  return (
    <Link
      href={withBroker(`/symbol/${encodeURIComponent(symbol)}`)}
      className="font-medium underline-offset-4 hover:underline"
    >
      {symbol}
    </Link>
  );
}
