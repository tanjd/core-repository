"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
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
import { NEGATIVE, POSITIVE } from "@/lib/chart-colors";
import type { NavTimeseriesItem } from "@/lib/types";

interface Props {
  data: NavTimeseriesItem[];
}

export function TwrByYearChart({ data }: Props) {
  const { range, setRange, visible, enabled } = useYearRange(data);
  const chartData = visible.map((d) => ({
    year: d.year.toString(),
    TWR: parseFloat(d.twr_pct.toFixed(2)),
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Time-Weighted Return by Year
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
              tickFormatter={(v) => `${Number(v ?? 0)}%`}
            />
            <Tooltip
              formatter={(v) => [`${Number(v ?? 0).toFixed(2)}%`, "TWR"]}
            />
            <Bar dataKey="TWR" radius={[4, 4, 0, 0]}>
              {chartData.map((d, i) => (
                <Cell key={i} fill={d.TWR >= 0 ? POSITIVE : NEGATIVE} />
              ))}
              <LabelList
                dataKey="TWR"
                position="top"
                fontSize={11}
                formatter={(v) => {
                  const n = Number(v ?? 0);
                  return `${n >= 0 ? "+" : ""}${n}%`;
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <ChartTable
          caption="Time-weighted return by year"
          columns={["Year", "TWR"]}
          rows={chartData.map((d) => [
            d.year,
            `${d.TWR >= 0 ? "+" : ""}${d.TWR}%`,
          ])}
        />
      </CardContent>
    </Card>
  );
}
