"use client";

import { useSyncExternalStore } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export type AgentTimelinePoint = { date: string; success: number; failed: number; items: number };

export function AgentTimelineChart({ data }: { data: AgentTimelinePoint[] }) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <div className="h-[220px] w-full flex items-center justify-center text-muted-foreground text-sm">
        加载图表中…
      </div>
    );
  }

  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 6" vertical={false} />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
          />
          <YAxis
            yAxisId="runs"
            tickLine={false}
            axisLine={false}
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            allowDecimals={false}
          />
          <YAxis
            yAxisId="items"
            orientation="right"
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
          <Area
            yAxisId="runs"
            type="monotone"
            dataKey="success"
            stackId="1"
            stroke="oklch(0.62 0.17 164)"
            fill="oklch(0.62 0.17 164 / 0.18)"
            strokeWidth={2}
            name="成功"
            isAnimationActive
            animationDuration={600}
          />
          <Area
            yAxisId="runs"
            type="monotone"
            dataKey="failed"
            stackId="1"
            stroke="oklch(0.55 0.19 27)"
            fill="oklch(0.55 0.19 27 / 0.12)"
            strokeWidth={2}
            name="失败"
            isAnimationActive
            animationDuration={700}
          />
          <Area
            yAxisId="items"
            type="monotone"
            dataKey="items"
            stroke="oklch(0.61 0.21 285)"
            fill="oklch(0.61 0.21 285 / 0.10)"
            strokeWidth={2}
            strokeDasharray="5 3"
            name="新增条目"
            isAnimationActive
            animationDuration={800}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
