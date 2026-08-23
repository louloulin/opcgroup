"use client";

import { useSyncExternalStore } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export type GrowthPoint = { date: string; products: number; communities: number };

export function GrowthTrendChart({ data }: { data: GrowthPoint[] }) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <div className="h-[260px] w-full flex items-center justify-center text-muted-foreground text-sm">
        加载图表中…
      </div>
    );
  }

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 6" vertical={false} />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              background: "hsl(var(--popover))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Line
            type="monotone"
            dataKey="products"
            stroke="oklch(0.61 0.21 285)"
            strokeWidth={2.5}
            dot={{ r: 3, strokeWidth: 0, fill: "oklch(0.61 0.21 285)" }}
            activeDot={{ r: 5 }}
            isAnimationActive
            animationDuration={700}
            name="产品"
          />
          <Line
            type="monotone"
            dataKey="communities"
            stroke="oklch(0.62 0.15 195)"
            strokeWidth={2.5}
            dot={{ r: 3, strokeWidth: 0, fill: "oklch(0.62 0.15 195)" }}
            activeDot={{ r: 5 }}
            isAnimationActive
            animationDuration={800}
            name="社区"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
