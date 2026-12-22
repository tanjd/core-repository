"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export type Range = "3Y" | "5Y" | "All";

/** Shows range buttons only once there are enough points for a range to mean something. */
export function useYearRange<T extends { year: number }>(data: T[]) {
  const [range, setRange] = useState<Range>("All");
  const years = range === "3Y" ? 3 : range === "5Y" ? 5 : Infinity;
  const visible = Number.isFinite(years) ? data.slice(-years) : data;
  return { range, setRange, visible, enabled: data.length >= 4 };
}

export function RangeButtons({
  range,
  onChange,
}: {
  range: Range;
  onChange: (r: Range) => void;
}) {
  return (
    <div role="group" aria-label="Range" className="flex gap-1">
      {(["3Y", "5Y", "All"] as const).map((r) => (
        <Button
          key={r}
          size="sm"
          variant={range === r ? "secondary" : "ghost"}
          className="h-6 px-2 text-xs"
          aria-pressed={range === r}
          onClick={() => onChange(r)}
        >
          {r}
        </Button>
      ))}
    </div>
  );
}

/** A plain-table alternative to a chart: screen-reader friendly and lets you read exact values. */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
        View as table
      </summary>
      <table className="mt-2 w-full tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {columns.map((c, i) => (
              <th
                key={c}
                scope="col"
                className={`py-1 font-medium ${i > 0 ? "text-right" : ""}`}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-b last:border-0">
              {r.map((cell, ci) => (
                <td
                  key={ci}
                  className={`py-1 ${ci > 0 ? "text-right font-mono" : ""}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Derives the table from the same rows the chart plots, so the two can't drift apart. */
export function DataAsTable({
  caption,
  data,
  format = (n: number) =>
    n.toLocaleString(undefined, { maximumFractionDigits: 2 }),
}: {
  caption: string;
  data: Record<string, string | number | null>[];
  format?: (n: number) => string;
}) {
  if (data.length === 0) return null;
  const columns = Object.keys(data[0]);
  return (
    <ChartTable
      caption={caption}
      columns={columns}
      rows={data.map((row) =>
        columns.map((c) =>
          typeof row[c] === "number" ? format(row[c]) : String(row[c]),
        ),
      )}
    />
  );
}
