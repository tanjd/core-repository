import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Provenance,
  type ProvenanceKind,
} from "@/components/shared/Provenance";
import { cn } from "@/lib/utils";
import { pnlColor, trendArrow } from "@/lib/formatters";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  valueClass?: string;
  /** Signed number the value represents; adds a ▲/▼ so gain/loss isn't colour-only. */
  trend?: number;
  /** A comparison line, e.g. "+4.2% vs 2024". `tone` colours it (and adds an arrow). */
  delta?: { text: string; tone?: number };
  /** Where the number comes from. */
  provenance?: ProvenanceKind;
}

export function KpiCard({
  title,
  value,
  subtitle,
  valueClass,
  trend,
  delta,
  provenance,
}: KpiCardProps) {
  const arrow = trend === undefined ? "" : trendArrow(trend);
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="flex items-center justify-between gap-2 text-sm font-medium text-muted-foreground">
          {title}
          {provenance && <Provenance kind={provenance} />}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p
          data-val=""
          className={cn(
            "text-2xl font-bold tracking-tight tabular-nums",
            valueClass,
          )}
        >
          {arrow && (
            <span
              role="img"
              aria-label={trend! > 0 ? "up" : "down"}
              className="mr-1 align-[0.15em] text-[0.55em]"
            >
              {arrow}
            </span>
          )}
          {value}
        </p>
        {delta && (
          <p
            data-val=""
            className={cn(
              "mt-0.5 text-xs font-medium",
              delta.tone === undefined
                ? "text-muted-foreground"
                : pnlColor(delta.tone),
            )}
          >
            {delta.tone !== undefined && trendArrow(delta.tone)} {delta.text}
          </p>
        )}
        {subtitle && (
          <p data-val="" className="mt-0.5 text-xs text-muted-foreground">
            {subtitle}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
