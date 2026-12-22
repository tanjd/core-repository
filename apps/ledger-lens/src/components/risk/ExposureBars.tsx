import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtCurrency, fmtPctPlain } from "@/lib/formatters";
import type { ExposureItem } from "@/lib/types";

interface Props {
  title: string;
  items: ExposureItem[];
  /** Currency used to format values; omit when items mix currencies. */
  currency?: string;
}

export function ExposureBars({ title, items, currency }: Props) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">No open positions.</p>
        )}
        {items.map((i) => (
          <div key={i.label} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{i.label}</span>
              <span className="font-mono text-muted-foreground">
                {fmtPctPlain(i.weight_pct, 1)}
                {currency ? ` · ${fmtCurrency(i.value, currency)}` : ""}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded bg-muted">
              <div
                className="h-full rounded bg-blue-500"
                style={{ width: `${Math.min(100, i.weight_pct)}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
