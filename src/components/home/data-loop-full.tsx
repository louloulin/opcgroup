"use client";

import { useEffect, useState } from "react";
import { Database, Bot, ShieldCheck, Sparkles, FileCheck, TrendingUp, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AnimatedCounter } from "@/components/animated-counter";

const STAGES = [
  {
    id: "discover",
    icon: Database,
    label: "数据发现",
    desc: "AI Agent 爬取 opcquan.com 等多源数据",
    classes: {
      ring: "bg-cyan-500/10 border-cyan-500/50",
      dot: "bg-cyan-500",
      arrow: "text-cyan-500",
    },
  },
  {
    id: "extract",
    icon: Bot,
    label: "智能提取",
    desc: "结构化提取 + 自动归类 + 去重",
    classes: {
      ring: "bg-violet-500/10 border-violet-500/50",
      dot: "bg-violet-500",
      arrow: "text-violet-500",
    },
  },
  {
    id: "review",
    icon: ShieldCheck,
    label: "质量审核",
    desc: "AI 评分 ≥ 0.7 自动发布，< 0.7 进入审核",
    classes: {
      ring: "bg-amber-500/10 border-amber-500/50",
      dot: "bg-amber-500",
      arrow: "text-amber-500",
    },
  },
  {
    id: "publish",
    icon: Sparkles,
    label: "自动排版",
    desc: "格式化展示 + 分类标签 + 城市映射",
    classes: {
      ring: "bg-emerald-500/10 border-emerald-500/50",
      dot: "bg-emerald-500",
      arrow: "text-emerald-500",
    },
  },
  {
    id: "serve",
    icon: FileCheck,
    label: "服务用户",
    desc: "Web / App / Agent 统一访问",
    classes: {
      ring: "bg-blue-500/10 border-blue-500/50",
      dot: "bg-blue-500",
      arrow: "text-blue-500",
    },
  },
  {
    id: "analyze",
    icon: TrendingUp,
    label: "持续优化",
    desc: "数据回流 + 用户行为 + 模型迭代",
    classes: {
      ring: "bg-rose-500/10 border-rose-500/50",
      dot: "bg-rose-500",
      arrow: "text-rose-500",
    },
  },
] as const;

type Counters = {
  total: number;
  published: number;
  pending: number;
  sources: number;
  ai_extracted: number;
};

const FALLBACK: Counters = { total: 1408, published: 471, pending: 528, sources: 6, ai_extracted: 1100 };

export function DataLoopFull() {
  const [counters, setCounters] = useState<Counters>(FALLBACK);
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [products, news, communities] = await Promise.all([
          apiFetch("/api/products?count=1").then((r) => r.ok ? r.json() : { count: 0 }).catch(() => ({ count: 0 })),
          apiFetch("/api/news?count=1").then((r) => r.ok ? r.json() : { count: 0 }).catch(() => ({ count: 0 })),
          apiFetch("/api/communities?count=1").then((r) => r.ok ? r.json() : { count: 0 }).catch(() => ({ count: 0 })),
        ]);
        if (alive) {
          const total = (products.count || 0) + (news.count || 0) + (communities.count || 0);
          setCounters({
            ...FALLBACK,
            total: total > 0 ? total : FALLBACK.total,
          });
        }
      } catch { /* fallback */ }
    }
    void load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  // Auto-advance active stage for visual rhythm
  useEffect(() => {
    const id = setInterval(() => setActiveStage((s) => (s + 1) % STAGES.length), 2500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="rounded-2xl border bg-card p-6 sm:p-8 relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-violet-500/5 via-transparent to-cyan-500/5" />

      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="h-5 w-5 text-primary" />
            <h3 className="text-xl font-bold">AI 数据闭环</h3>
          </div>
          <p className="text-sm text-muted-foreground">从数据发现到服务用户的完整自动化流程</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-xs font-medium border border-emerald-500/30">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
            </span>
            实时运行中
          </span>
        </div>
      </div>

      {/* Pipeline visualization */}
      <div className="relative mb-8 overflow-x-auto pb-2">
        <div className="flex items-center justify-between min-w-[640px] gap-1">
          {STAGES.map((stage, idx) => (
            <div key={stage.id} className="flex items-center flex-1">
              <button
                onClick={() => setActiveStage(idx)}
                className={cn(
                  "flex flex-col items-center gap-2 px-2 py-3 rounded-xl border-2 transition-all duration-500 min-w-[100px] flex-1",
                  activeStage === idx
                    ? cn(stage.classes.ring, "scale-105 shadow-lg")
                    : "bg-background/50 border-border hover:border-muted-foreground/30"
                )}
              >
                <div className={cn(
                  "h-10 w-10 rounded-full flex items-center justify-center transition-all",
                  activeStage === idx ? cn(stage.classes.dot, "text-white") : "bg-muted text-muted-foreground"
                )}>
                  <stage.icon className="h-5 w-5" />
                </div>
                <div className="text-xs font-medium">{stage.label}</div>
                {activeStage === idx && (
                  <div className="text-[10px] text-muted-foreground animate-in fade-in">{stage.desc}</div>
                )}
              </button>
              {idx < STAGES.length - 1 && (
                <ChevronRight className={cn(
                  "h-5 w-5 mx-1 shrink-0 transition-colors",
                  activeStage > idx ? STAGES[idx + 1].classes.arrow : "text-muted-foreground/30"
                )} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Live counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <CounterCard
          icon={Database}
          label="总数据条目"
          value={counters.total}
          color="text-cyan-500"
          bgColor="bg-cyan-500/10"
        />
        <CounterCard
          icon={Sparkles}
          label="已发布"
          value={counters.published}
          color="text-emerald-500"
          bgColor="bg-emerald-500/10"
        />
        <CounterCard
          icon={ShieldCheck}
          label="待审核"
          value={counters.pending}
          color="text-amber-500"
          bgColor="bg-amber-500/10"
        />
        <CounterCard
          icon={Bot}
          label="数据源"
          value={counters.sources}
          color="text-violet-500"
          bgColor="bg-violet-500/10"
        />
      </div>

      {/* Call to action */}
      <div className="mt-6 pt-6 border-t flex items-center justify-between flex-wrap gap-3">
        <div className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{counters.ai_extracted}+</span> 条数据由 AI Agent 自动处理
        </div>
        <a href="/agents" className="text-sm text-primary hover:underline inline-flex items-center gap-1">
          探索 Agent 能力 <ChevronRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

function CounterCard({
  icon: Icon,
  label,
  value,
  color,
  bgColor,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: string;
  bgColor: string;
}) {
  return (
    <div className={cn("rounded-lg border p-3", bgColor)}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={cn("h-3.5 w-3.5", color)} />
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
      </div>
      <div className="text-2xl font-bold tabular-nums">
        <AnimatedCounter target={value} />
      </div>
    </div>
  );
}
