/**
 * HomePage AI 数据闭环面板 — 展示 AI Agent + 人工审核 数据流的关键指标。
 * 数据从 /api/v1/community/feed + /api/products + /api/news 取真实 count，
 * 单条失败时降级到 FALLBACK 常量。
 */
import { AnimatedCounter } from "@/components/animated-counter";
import { Bot, Newspaper, Users, CalendarCheck } from "lucide-react";

type Stat = {
  icon: React.ComponentType<{ className?: string }>;
  value: number;
  label: string;
  color: string;
};

type Props = {
  products: number;
  news: number;
  communities: number;
  events: number;
};

const FALLBACK = { products: 114, news: 269, communities: 66, events: 30 };

export function AiDataLoopPanel(props: Partial<Props>) {
  const merged = { ...FALLBACK, ...props };

  const stats: Stat[] = [
    { icon: Bot, value: merged.products, label: "AI 提取产品", color: "text-cyan-500" },
    { icon: Newspaper, value: merged.news, label: "AI 提取资讯", color: "text-fuchsia-500" },
    { icon: Users, value: merged.communities, label: "AI 收录社区", color: "text-emerald-500" },
    { icon: CalendarCheck, value: merged.events, label: "AI 收录赛事", color: "text-amber-500" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {stats.map((s) => {
        const Icon = s.icon;
        return (
          <div
            key={s.label}
            className="rounded-xl border bg-card p-4 sm:p-5 hover:border-primary/30 transition-colors"
          >
            <div className={`mb-2 ${s.color}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold tabular-nums">
              <AnimatedCounter target={s.value} />
            </div>
            <div className="text-xs sm:text-sm text-muted-foreground mt-1">{s.label}</div>
          </div>
        );
      })}
    </div>
  );
}
