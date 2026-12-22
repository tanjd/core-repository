"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartTable,
  RangeButtons,
  useYearRange,
} from "@/components/shared/ChartTools";
import { SERIES } from "@/lib/chart-colors";
import type { NavTimeseriesItem } from "@/lib/types";
import { fmtUsd } from "@/lib/formatters";

interface Props {
  data: NavTimeseriesItem[];
}

export function PortfolioGrowthChart({ data }: Props) {
  const { range, setRange, visible, enabled } = useYearRange(data);
  const chartData = visible.map((d) => ({
    year: d.year.toString(),
    NAV: d.nav_current,
    "TWR%": d.twr_pct,
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Portfolio Value by Year
        </CardTitle>
        {enabled && <RangeButtons range={range} onChange={setRange} />}
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart
            data={chartData}
            margin={{ top: 4, right: 8, bottom: 4, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="year" tick={{ fontSize: 11 }} />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => fmtUsd(Number(v ?? 0))}
            />
            <Tooltip formatter={(v) => fmtUsd(Number(v ?? 0))} />
            <Line
              type="monotone"
              dataKey="NAV"
              stroke={SERIES.primary}
              strokeWidth={2}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
        <ChartTable
          caption="Portfolio value by year"
          columns={["Year", "NAV", "TWR"]}
          rows={chartData.map((d) => [
            d.year,
            fmtUsd(d.NAV),
            `${d["TWR%"].toFixed(2)}%`,
          ])}
        />
      </CardContent>
    </Card>
  );
}
