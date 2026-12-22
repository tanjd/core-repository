import { afterEach, describe, expect, it } from "vitest";
import {
  fmtCompact,
  fmtCurrency,
  fmtSgd,
  fmtUsd,
  setDisplayCurrency,
} from "./formatters";

// Intl joins a currency code and the number with a non-breaking space, which keeps them on one line.
const n = (s: string) => s.replace(/\u00a0/g, " ");

afterEach(() => setDisplayCurrency("USD", 1));

describe("display currency", () => {
  it("shows every amount exactly as reported while the display currency is USD", () => {
    expect(n(fmtUsd(1234.5))).toBe("$1,234.50");
    expect(n(fmtCurrency(1000, "SGD"))).toBe("SGD 1,000.00");
    expect(n(fmtCurrency(10, "EUR"))).toBe("€10.00");
  });

  it("converts USD amounts with the supplied rate", () => {
    setDisplayCurrency("SGD", 1.25);
    expect(n(fmtUsd(100))).toBe("SGD 125.00");
    expect(n(fmtCurrency(100, "USD"))).toBe("SGD 125.00");
    expect(n(fmtUsd(-40))).toBe("-SGD 50.00");
  });

  it("never converts amounts that are already in another currency", () => {
    setDisplayCurrency("SGD", 1.25);
    expect(n(fmtCurrency(1000, "SGD"))).toBe("SGD 1,000.00");
    expect(n(fmtCurrency(10, "EUR"))).toBe("€10.00"); // no rate for EUR, so it stays EUR
    expect(n(fmtSgd(1000))).toBe("SGD 1,000.00");
  });

  it("converts compact chart-axis figures too", () => {
    setDisplayCurrency("SGD", 2);
    expect(n(fmtCompact(1500))).toBe("SGD 3K");
  });

  it("labels the currency in full so a converted figure can't pass for USD", () => {
    setDisplayCurrency("SGD", 1.25);
    expect(n(fmtUsd(1))).not.toContain("$");
  });

  it("falls back to a plain code for something that is not an ISO currency", () => {
    expect(n(fmtCurrency(5, "???"))).toBe("5.00 ???");
  });
});
