"use client";

import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useFx } from "@/hooks/useStatement";
import { setDisplayCurrency } from "@/lib/formatters";
import type { FxRateItem } from "@/lib/types";

const STORAGE_KEY = "ledger-lens:display-currency";

interface CurrencyContextValue {
  /** The currency USD amounts are shown in ("USD" = as reported, nothing converted). */
  currency: string;
  setCurrency: (c: string) => void;
  /** "USD" plus every currency IBKR printed a rate for. */
  options: string[];
  /** The rate behind the active conversion; null while showing USD. */
  rate: FxRateItem | null;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: "USD",
  setCurrency: () => {},
  options: ["USD"],
  rate: null,
});

export function useCurrency() {
  return useContext(CurrencyContext);
}

/**
 * Converts USD amounts to a chosen currency using only rates printed on the user's own IBKR
 * statements (see GET /api/fx) — nothing from a market-data feed.
 *
 * Formatting lives in module-level functions (`fmtUsd`, `fmtCurrency`) that ~100 call sites use
 * outside React, so the active rate is pushed into them here, during render and before any child
 * renders. Changing the currency re-keys the subtree so everything formats again.
 */
export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useFx();
  const [preferred, setPreferred] = useState("USD");
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    // Restoring a saved preference can only happen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreferred(localStorage.getItem(STORAGE_KEY) ?? "USD");
    setRestored(true);
  }, []);

  const rates = useMemo(() => data?.rates ?? [], [data]);
  const options = useMemo(
    () => ["USD", ...rates.map((r) => r.currency)],
    [rates],
  );
  const rate = rates.find((r) => r.currency === preferred) ?? null;
  // An unknown/unavailable preference falls back to USD rather than showing wrong numbers.
  const currency = rate ? preferred : "USD";

  setDisplayCurrency(currency, rate?.per_usd ?? 1);

  const setCurrency = useCallback((c: string) => {
    setPreferred(c);
    localStorage.setItem(STORAGE_KEY, c);
  }, []);

  const value = useMemo(
    () => ({
      currency,
      setCurrency,
      options,
      rate: currency === "USD" ? null : rate,
    }),
    [currency, setCurrency, options, rate],
  );

  // Don't flash USD figures while a saved non-USD choice is still waiting for its rate.
  const waiting = !restored || (preferred !== "USD" && isLoading);

  return (
    <CurrencyContext.Provider value={value}>
      {waiting ? null : <Fragment key={currency}>{children}</Fragment>}
    </CurrencyContext.Provider>
  );
}
