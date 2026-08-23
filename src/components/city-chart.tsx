"use client";

import { useSyncExternalStore } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

const COLORS = [
  "hsl(var(--primary))",
  "hsl(262, 83%, 58%)",
  "hsl(187, 85%, 53%)",
  "hsl(142, 71%, 45%)",
  "hsl(24, 95%, 53%)",
  "hsl(326, 100%, 74%)",
];

export function CityChart({ data }: { data: { city: string; count: number }[] }) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <div
        className="h-[280px] w-full min-w-[200px] flex items-center justify-center text-muted-foreground text-sm"
        suppressHydrationWarning
      >
        加载图表中...
      </div>
    );
  }

  return (
    <div className="h-[280px] w-full min-w-[200px]" suppressHydrationWarning>
      <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={280}>
        <BarChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
          <XAxis dataKey="city" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: "8px",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
