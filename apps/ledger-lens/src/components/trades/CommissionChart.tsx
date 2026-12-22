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
import { DataAsTable } from "@/components/shared/ChartTools";
import { SERIES } from "@/lib/chart-colors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CommissionTimeseriesItem } from "@/lib/types";
import { fmtUsd } from "@/lib/formatters";

interface Props {
  data: CommissionTimeseriesItem[];
}

export function CommissionChart({ data }: Props) {
  // Commissions are stored as negative — show absolute values for readability
  const chartData = data.map((d) => ({
    year: d.year.toString(),
    Stocks: parseFloat(Math.abs(d.stocks).toFixed(2)),
    Forex: parseFloat(Math.abs(d.forex).toFixed(2)),
  }));

  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Commissions Paid by Year
        </CardTitle>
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
            <Bar dataKey="Stocks" fill={SERIES.primary} radius={[3, 3, 0, 0]} />
            <Bar
              dataKey="Forex"
              fill={SERIES.secondary}
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
        <DataAsTable
          caption="Commissions paid by year"
          data={chartData}
          format={fmtUsd}
        />
      </CardContent>
    </Card>
  );
}
