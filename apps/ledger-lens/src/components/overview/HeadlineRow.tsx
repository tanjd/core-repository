"use client";

import Link from "next/link";
import { Lightbulb } from "lucide-react";
import { KpiCard } from "@/components/overview/KpiCard";
import { useBroker } from "@/context/BrokerContext";
import { useBrokerInfo, useRisk, useWithholding } from "@/hooks/useStatement";
import { fmtPct, fmtPctPlain, fmtUsd, pnlColor } from "@/lib/formatters";
import type {
  DividendTimeseriesItem,
  NavTimeseriesItem,
  XirrTimeseriesItem,
} from "@/lib/types";

interface Props {
  year: number;
  navData: NavTimeseriesItem[];
  dividendData: DividendTimeseriesItem[];
  xirrData?: XirrTimeseriesItem[];
  /** Combined view that includes Moomoo's approximate figures. */
  includesEstimate: boolean;
}

/** The five-second answer: what am I worth, how am I doing, what did it pay, how much is idle. */
export function HeadlineRow({
  year,
  navData,
  dividendData,
  xirrData,
  includesEstimate,
}: Props) {
  const { selectedBroker } = useBroker();
  const { data: risk } = useRisk(year, selectedBroker);
  const { data: info } = useBrokerInfo();

  // Which brokers (in the current selection) have a statement for a given year. Comparing two
  // years is only meaningful when the same brokers cover both; and only IBKR reports a return,
  // income and cash — a year that has just a Moomoo snapshot has none of those.
  const covered = (y: number) =>
    (info ?? [])
      .filter(
        (b) =>
          (!selectedBroker || b.broker === selectedBroker) &&
          b.years.includes(y),
      )
      .map((b) => b.broker)
      .sort()
      .join(",");
  const sameCoverage = covered(year) === covered(year - 1);
  const hasIbkr = covered(year).split(",").includes("ibkr");
  const noIbkr = `No IBKR statement for ${year}`;

  const cur = navData.find((d) => d.year === year);
  const prev = navData.find((d) => d.year === year - 1);
  if (!cur) return null;

  const navDelta =
    sameCoverage && prev && prev.nav_current > 0
      ? ((cur.nav_current - prev.nav_current) / prev.nav_current) * 100
      : null;
  const twrDelta = sameCoverage && prev ? cur.twr_pct - prev.twr_pct : null;
  const income = dividendData.find((d) => d.year === year)?.net ?? 0;
  const prevIncome = dividendData.find((d) => d.year === year - 1)?.net;
  const xirr = xirrData?.at(-1)?.xirr_pct ?? null;

  return (
    <section aria-label="Headline figures" className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title={`Net worth · end ${year}`}
          value={fmtUsd(cur.nav_current)}
          provenance={includesEstimate ? "estimated" : "reported"}
          delta={
            navDelta === null
              ? undefined
              : {
                  text: `${fmtPct(navDelta, 1)} vs end ${year - 1} (incl. deposits)`,
                  tone: navDelta,
                }
          }
        />
        <KpiCard
          title={`Return · ${year}`}
          value={hasIbkr ? fmtPct(cur.twr_pct) : "—"}
          valueClass={hasIbkr ? pnlColor(cur.twr_pct) : undefined}
          trend={hasIbkr ? cur.twr_pct : undefined}
          provenance="reported"
          delta={
            twrDelta === null
              ? undefined
              : {
                  text: `${twrDelta >= 0 ? "+" : ""}${twrDelta.toFixed(1)} pts vs ${year - 1}`,
                  tone: twrDelta,
                }
          }
          subtitle={
            !hasIbkr
              ? noIbkr
              : xirr === null
                ? "Time-weighted (IBKR)"
                : `Since you started, money-weighted: ${fmtPct(xirr, 1)}/yr`
          }
        />
        <KpiCard
          title={`Income · ${year}`}
          value={hasIbkr ? fmtUsd(income) : "—"}
          provenance="reported"
          delta={
            !hasIbkr || !sameCoverage || prevIncome === undefined
              ? undefined
              : {
                  text: `${fmtUsd(income - prevIncome)} vs ${year - 1}`,
                  tone: income - prevIncome,
                }
          }
          subtitle={hasIbkr ? "Dividends after withholding tax" : noIbkr}
        />
        <KpiCard
          title="Cash"
          value={risk?.cash_pct == null ? "—" : fmtPctPlain(risk.cash_pct, 1)}
          provenance="reported"
          subtitle={
            risk?.cash_pct == null
              ? "No cash balance reported"
              : `${fmtUsd(risk.cash_value)} of ${fmtUsd(risk.nav_total)} (IBKR)`
          }
        />
      </div>
      <Insights year={year} />
    </section>
  );
}

function Insights({ year }: { year: number }) {
  const { selectedBroker, withBroker } = useBroker();
  const { data: risk } = useRisk(year, selectedBroker);
  const { data: wh } = useWithholding(year, selectedBroker);

  const items: { text: string; href: string; cta: string }[] = [];
  const top = risk?.largest[0];
  if (risk && top && risk.top1_pct >= 25 && risk.position_count > 1) {
    items.push({
      text: `${top.symbol} is ${fmtPctPlain(risk.top1_pct, 0)} of your portfolio — about ${risk.effective_positions.toFixed(1)} equal-sized positions' worth of diversification.`,
      href: "/risk",
      cta: "See concentration",
    });
  }
  if (risk?.cash_pct != null && risk.cash_pct >= 30) {
    items.push({
      text: `${fmtPctPlain(risk.cash_pct, 0)} of your IBKR account is sitting in cash.`,
      href: "/risk",
      cta: "See cash drag",
    });
  }
  const w = wh?.summaries.find((s) => s.currency === "USD") ?? wh?.summaries[0];
  if (w && w.gross_dividends > 0 && w.effective_rate_pct >= 25) {
    items.push({
      text: `Withholding tax took ${fmtPctPlain(w.effective_rate_pct, 0)} of your ${year} dividends (${w.currency} ${w.tax_withheld.toFixed(2)}).`,
      href: "/tax",
      cta: "See withholding",
    });
  }
  const moomoo = risk?.broker_exposure.find((b) => b.label === "moomoo");
  if (!selectedBroker && moomoo && moomoo.weight_pct > 0) {
    items.push({
      text: `Moomoo is ${fmtPctPlain(moomoo.weight_pct, 0)} of the value shown, and its exports are approximate.`,
      href: "/holdings",
      cta: "See holdings",
    });
  }
  if (items.length === 0) return null;

  return (
    <ul
      aria-label="Insights"
      className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-sm"
    >
      {items.map((i) => (
        <li key={i.text} className="flex items-start gap-2">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>
            {i.text}{" "}
            <Link
              href={withBroker(i.href)}
              className="whitespace-nowrap font-medium underline-offset-4 hover:underline"
            >
              {i.cta} →
            </Link>
          </span>
        </li>
      ))}
    </ul>
  );
}
