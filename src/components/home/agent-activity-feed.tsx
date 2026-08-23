"use client";

import { useEffect, useState } from "react";
import { Bot, Newspaper, Building2, Rocket, Calendar, Wrench, MapPin, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

type ActivityItem = {
  id: string;
  type: string;
  status: string;
  at: string;
  delta: number;
};

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  news: Newspaper,
  product: Rocket,
  community: Building2,
  tool: Wrench,
  radar: Sparkles,
  event: Calendar,
  venue: MapPin,
};

const TYPE_COLORS: Record<string, string> = {
  news: "text-cyan-500",
  product: "text-fuchsia-500",
  community: "text-emerald-500",
  tool: "text-amber-500",
  radar: "text-violet-500",
  event: "text-blue-500",
  venue: "text-rose-500",
};

const STATUS_STYLES: Record<string, { label: string; class: string }> = {
  pending_review: { label: "审核中", class: "bg-amber-500/10 text-amber-600 border-amber-500/30" },
  published: { label: "已发布", class: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" },
  rejected: { label: "已拒绝", class: "bg-rose-500/10 text-rose-600 border-rose-500/30" },
};

function timeAgo(seconds: number): string {
  if (seconds < 60) return `${seconds}s 前`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m 前`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h 前`;
  return `${Math.floor(seconds / 86400)}d 前`;
}

export function AgentActivityFeed() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await apiFetch("/api/v1/activity?limit=12");
        if (!alive) return;
        if (res.ok) {
          const j = await res.json();
          setItems(j.items || []);
        }
      } catch { /* noop */ }
      finally { if (alive) setLoading(false); }
    }
    void load();
    const refresh = setInterval(load, 30000); // refresh every 30s
    const tickInterval = setInterval(() => setTick((t) => t + 1), 1000); // tick for timeAgo
    return () => { alive = false; clearInterval(refresh); clearInterval(tickInterval); };
  }, []);

  // Re-render time labels
  useEffect(() => { /* tick triggers re-render */ }, [tick]);

  return (
    <div className="rounded-xl border bg-card p-5 sm:p-6 relative overflow-hidden">
      {/* Gradient overlay */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-primary/5 via-transparent to-violet-500/5" />

      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          <h3 className="text-base font-semibold">Agent 实时活动</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-xs font-medium border border-emerald-500/30">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
          </span>
          LIVE
        </span>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 bg-muted/50 rounded animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-sm text-muted-foreground py-8 text-center">
          <Bot className="h-8 w-8 mx-auto mb-2 opacity-30" />
          暂无活动，等待下一次爬取…
        </div>
      ) : (
        <div className="space-y-1.5 max-h-[320px] overflow-y-auto">
          {items.map((item, idx) => {
            const Icon = TYPE_ICONS[item.type] ?? Sparkles;
            const color = TYPE_COLORS[item.type] ?? "text-muted-foreground";
            const status = STATUS_STYLES[item.status] ?? { label: item.status, class: "bg-muted text-muted-foreground border-muted" };
            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors group",
                  idx === 0 && "animate-in slide-in-from-top-2 fade-in"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", color)} />
                <span className="text-sm font-medium capitalize flex-1 min-w-0 truncate">
                  {item.type}
                </span>
                <span className={cn(
                  "text-[10px] px-1.5 py-0.5 rounded border font-medium shrink-0",
                  status.class
                )}>
                  {status.label}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums shrink-0 w-14 text-right">
                  {timeAgo(item.delta)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3 pt-3 border-t flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Sparkles className="h-3 w-3" />
          每 30s 自动刷新
        </span>
        <a href="/agents" className="hover:text-primary transition-colors">查看所有 Agent →</a>
      </div>
    </div>
  );
}
