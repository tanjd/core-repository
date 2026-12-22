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
import { SERIES } from "@/lib/chart-colors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DepositTimeseriesItem } from "@/lib/types";
import { fmtUsd } from "@/lib/formatters";

interface Props {
  data: DepositTimeseriesItem[];
}

export function DepositVsGrowthChart({ data }: Props) {
  const { range, setRange, visible, enabled } = useYearRange(data);
  const chartData = visible.map((d) => ({
    year: d.year.toString(),
    Deposits: d.total_deposits,
    Cumulative: d.cumulative_deposits,
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Deposits Over Time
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
            <Bar
              dataKey="Deposits"
              fill={SERIES.primary}
              radius={[3, 3, 0, 0]}
            />
            <Bar
              dataKey="Cumulative"
              fill={SERIES.secondary}
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
        <DataAsTable
          caption="Deposits over time"
          data={chartData}
          format={fmtUsd}
        />
      </CardContent>
    </Card>
  );
}
