// Shared formatting utilities for numbers, currencies, percentages, and dates.

// Display currency. "USD" (the default) shows every amount exactly as reported. Any other choice
// converts amounts that are denominated in USD — the base currency of the statements — using the
// rate IBKR printed on its latest statement. Amounts natively in another currency are never
// converted: a SGD deposit stays a SGD deposit. Set by CurrencyProvider; centralising it here
// means every fmtUsd / fmtCurrency call site picks it up without being touched.
let display = { currency: "USD", perUsd: 1 };

export function setDisplayCurrency(currency: string, perUsd: number): void {
  display = { currency, perUsd };
}

export function getDisplayCurrency(): string {
  return display.currency;
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(
  currency: string,
  compact = false,
): Intl.NumberFormat | null {
  const key = `${currency}|${compact}`;
  let f = formatters.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        ...(compact
          ? { notation: "compact", maximumFractionDigits: 1 }
          : { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      });
    } catch {
      return null; // not an ISO code
    }
    formatters.set(key, f);
  }
  return f;
}

function fmtNative(value: number, currency: string, compact = false): string {
  const f = formatter(currency, compact);
  return f ? f.format(value) : `${value.toFixed(2)} ${currency}`;
}

/** Amounts denominated in USD shown in the chosen display currency (a no-op while it is USD). */
function toDisplay(
  value: number,
  currency: string,
): { value: number; currency: string } {
  return display.currency !== "USD" && currency === "USD"
    ? { value: value * display.perUsd, currency: display.currency }
    : { value, currency };
}

export function fmtUsd(value: number): string {
  return fmtCurrency(value, "USD");
}

/** A SGD amount as reported (never converted). Shown as "SGD 1,234.00" so it can't pass for USD. */
export function fmtSgd(value: number): string {
  return fmtNative(value, "SGD");
}

/** Format an amount in its own ISO currency; USD amounts follow the display currency. */
export function fmtCurrency(value: number, currency: string): string {
  const d = toDisplay(value, currency);
  return fmtNative(d.value, d.currency);
}

export function fmtCompact(value: number): string {
  const d = toDisplay(value, "USD");
  return fmtNative(d.value, d.currency, true);
}

/** "▲" / "▼" / "" — a non-colour cue for gain/loss, so meaning survives colour blindness. */
export function trendArrow(value: number): string {
  if (value > 0) return "▲";
  if (value < 0) return "▼";
  return "";
}

export function fmtPct(value: number, decimals = 2): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(decimals)}%`;
}

export function fmtPctPlain(value: number, decimals = 2): string {
  return `${value.toFixed(decimals)}%`;
}

export function fmtQty(value: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  }).format(value);
}

/** Returns Tailwind color class for positive/negative/zero values. */
export function pnlColor(value: number): string {
  if (value > 0) return "text-green-600 dark:text-green-400";
  if (value < 0) return "text-red-500 dark:text-red-400";
  return "text-muted-foreground";
}

/** Format ISO date string as "DD MMM YYYY". */
export function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Format "2025-01" month key as "Jan 2025". */
export function fmtMonth(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  const d = new Date(Number(year), Number(month) - 1, 1);
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}
