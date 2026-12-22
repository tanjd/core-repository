"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  DataAsTable,
  RangeButtons,
  useYearRange,
} from "@/components/shared/ChartTools";
import { NEGATIVE, POSITIVE, SERIES } from "@/lib/chart-colors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DividendTimeseriesItem } from "@/lib/types";
import { fmtUsd } from "@/lib/formatters";

interface Props {
  data: DividendTimeseriesItem[];
}

export function DividendGrowthChart({ data }: Props) {
  const { range, setRange, visible, enabled } = useYearRange(data);
  const chartData = visible.map((d) => ({
    year: d.year.toString(),
    Gross: d.gross,
    Net: d.net,
    Withholding: Math.abs(d.withholding),
    Fees: Math.abs(d.fees),
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Annual Dividend Income
        </CardTitle>
        {enabled && <RangeButtons range={range} onChange={setRange} />}
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart
            data={chartData}
            margin={{ top: 4, right: 8, bottom: 4, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="year" tick={{ fontSize: 11 }} />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => fmtUsd(Number(v ?? 0))}
            />
            <Tooltip
              formatter={(v, n) => [fmtUsd(Number(v ?? 0)), String(n ?? "")]}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="Gross" fill={POSITIVE} radius={[3, 3, 0, 0]} />
            <Bar dataKey="Net" fill={SERIES.primary} radius={[3, 3, 0, 0]} />
            <Bar dataKey="Withholding" fill="#f59e0b" radius={[3, 3, 0, 0]} />
            <Bar dataKey="Fees" fill={NEGATIVE} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <DataAsTable
          caption="Annual dividend income"
          data={chartData}
          format={fmtUsd}
        />
      </CardContent>
    </Card>
  );
}
