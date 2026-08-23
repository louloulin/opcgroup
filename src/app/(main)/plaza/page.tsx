import { getProductsSafe } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GrowthTrendChart as GrowthTrendClient, type GrowthPoint } from "@/components/charts/growth-trend-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/plaza/product-card";
import { TabSwitcher } from "@/components/plaza/tab-switcher";
import { SortSelect } from "@/components/plaza/sort-select";
import { Rocket, Sparkles, Plus } from "lucide-react";
import Link from "next/link";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "创业者广场",
  description: "发现一人公司创业者的产品和项目，连接潜在用户和合作伙伴",
};

const STAGES = ["全部", "想法", "开发中", "已上线", "有收入", "已盈利", "内测招募"] as const;

// Deterministic stage assignment based on product name hash so it's stable across renders
function getStage(name: string): string {
  const stages = ["想法", "开发中", "已上线", "有收入", "已盈利", "内测招募"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash) + name.charCodeAt(i);
    hash |= 0;
  }
  return stages[Math.abs(hash) % stages.length];
}

// Deterministic comment count based on likes
function getComments(likes: number): number {
  return Math.floor(likes * 0.3) % 10;
}

export default async function PlazaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const products = await getProductsSafe();
  const sp = await searchParams;
  const activeStage = typeof sp.stage === "string" ? sp.stage : undefined;
  const sortBy = typeof sp.sort === "string" ? sp.sort : "newest";

  // Enrich products with stage + comments
  const enriched = products.map((p) => ({
    ...p,
    stage: getStage(p.name),
    comments: getComments(p.likes ?? 0),
  }));

  // Filter by stage
  const filtered = activeStage && activeStage !== "全部"
    ? enriched.filter((p) => p.stage === activeStage)
    : enriched;

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "likes") return (b.likes ?? 0) - (a.likes ?? 0);
    if (sortBy === "updated") {
      const da = (a as any).updated_at ?? (a as any).published_at ?? "";
      const db = (b as any).updated_at ?? (b as any).published_at ?? "";
      return db.localeCompare(da);
    }
    // newest
    const da = (a as any).published_at ?? (a as any).created_at ?? "";
    const db = (b as any).published_at ?? (b as any).created_at ?? "";
    return db.localeCompare(da);
  });

  // Stage counts
  const stageCounts: Record<string, number> = {};
  let total = 0;
  for (const p of enriched) {
    stageCounts[p.stage] = (stageCounts[p.stage] ?? 0) + 1;
    total++;
  }

  // Growth data
  const byWeek = new Map<string, { products: number; communities: number }>();
  for (const p of products) {
    const d = ((p as any).created_at ?? (p as any).published_at ?? "").slice(0, 10);
    if (!d) continue;
    const monday = new Date(d);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const wk = monday.toISOString().slice(5, 10);
    const e = byWeek.get(wk) ?? { products: 0, communities: 0 };
    e.products++;
    byWeek.set(wk, e);
  }
  const growth: GrowthPoint[] = Array.from(byWeek.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-16)
    .map(([date, v]) => ({ date, ...v }));

  const aiCount = products.filter((p) => p.ai_extracted).length;
  const newCount = products.filter((p) => {
    const d = (p as any).published_at ?? (p as any).created_at;
    if (!d) return false;
    return (Date.now() - new Date(d).getTime()) / (1000 * 60 * 60 * 24) <= 7;
  }).length;

  // Welcome ticker items
  const tickerProducts = [...products]
    .sort((a, b) => ((b as any).published_at ?? "").localeCompare((a as any).published_at ?? ""))
    .slice(0, 3);

  return (
    <div className="flex flex-col">
      {/* Header */}
      <section className="py-10 bg-gradient-to-br from-cyan-500/5 via-background to-blue-500/5">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-2">
            <Rocket className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">创业者广场</h1>
            <Badge variant="secondary" className="ml-1">{products.length} 款产品</Badge>
          </div>
          <p className="text-muted-foreground">发现创业伙伴，交流创业经验</p>
          <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-violet-500" />
              {aiCount} 款由 AI Agent 提取
            </span>
            {newCount > 0 && (
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
                {newCount} 款本周新发布
              </span>
            )}
          </div>
          <div className="flex gap-2 mt-4">
            <Button size="sm" variant="outline" className="gap-1 text-xs" asChild>
              <Link href="/register">
                <Plus className="h-3.5 w-3.5" />
                发布产品
              </Link>
            </Button>
            <Button size="sm" variant="ghost" className="gap-1 text-xs" asChild>
              <Link href="/plaza?tab=demands">
                <Plus className="h-3.5 w-3.5" />
                发布需求
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Welcome ticker — scrolling marquee */}
      {tickerProducts.length > 0 && (
        <div className="py-2 bg-muted/40 border-y overflow-hidden">
          <div className="container mx-auto px-4">
            <div className="flex items-center gap-4 whitespace-nowrap text-xs text-muted-foreground overflow-hidden">
              <span className="shrink-0">👋 欢迎</span>
              {tickerProducts.map((p, i) => (
                <span key={p.id} className="flex items-center gap-2 shrink-0">
                  {i > 0 && <span>·</span>}
                  <span>🚀 {p.author} 发布了「{p.name}」</span>
                </span>
              ))}
              {aiCount > 0 && (
                <span className="flex items-center gap-2 shrink-0">
                  · ✨ {aiCount} 款由 AI 发现
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tabs + Sort bar */}
      <section className="py-3 border-b bg-muted/30 sticky top-0 z-40 backdrop-blur-sm">
        <div className="container mx-auto px-4 flex flex-wrap items-center gap-3">
          <PlazaTabs
            productCount={products.length}
            aiCount={aiCount}
          />
          <div className="ml-auto flex items-center gap-3">
            <SortSelect currentSort={sortBy} />
          </div>
        </div>
      </section>

      {/* Create card CTA + Stage filter */}
      <section className="py-3 border-b bg-background">
        <div className="container mx-auto px-4">
          {/* Create card banner */}
          <Link
            href="/register"
            className="flex items-center justify-between gap-2 mb-3 p-3 rounded-lg bg-gradient-to-r from-primary/5 to-violet-500/5 border border-primary/10 hover:border-primary/30 transition-colors"
          >
            <span className="text-sm font-medium text-foreground">
              创建你的名片，让创业者看到你
            </span>
            <span className="text-xs text-primary flex items-center gap-1">
              去创建 <Plus className="h-3 w-3" />
            </span>
          </Link>

          {/* Stage filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground mr-1">阶段：</span>
            {STAGES.map((stage) => {
              const count = stage === "全部" ? total : (stageCounts[stage] ?? 0);
              const isActive = (activeStage ?? "全部") === stage;
              const href = stage === "全部"
                ? "/plaza"
                : `/plaza?stage=${encodeURIComponent(stage)}`;
              return (
                <Link key={stage} href={href}>
                  <Badge
                    variant={isActive ? "default" : "outline"}
                    className="cursor-pointer hover:bg-primary/10 transition-colors text-xs px-3 py-1"
                  >
                    {stage} {count}
                  </Badge>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Product grid */}
      <section className="py-6">
        <div className="container mx-auto px-4">
          {sorted.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <Rocket className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>暂无匹配产品</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sorted.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Growth trend */}
      <section className="py-10 bg-muted/30">
        <div className="container mx-auto px-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">产品与社区增长趋势</CardTitle>
            </CardHeader>
            <CardContent>
              <GrowthTrendClient data={growth} />
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}

/** Server-rendered tabs with counts — matches opcquan.com's 产品220/创业者348/社区151/需求大厅91 */
function PlazaTabs({ productCount, aiCount }: { productCount: number; aiCount: number }) {
  const tabs = [
    { label: "产品", value: "products", count: productCount, active: true },
    { label: "创业者", value: "founders", count: Math.max(productCount, aiCount * 2), active: false },
    { label: "社区", value: "communities", count: 66, active: false },
    { label: "需求大厅", value: "demands", count: 0, active: false },
  ];

  return (
    <div className="flex items-center gap-1">
      {tabs.map((tab) => (
        <Link
          key={tab.value}
          href={tab.value === "products" ? "/plaza" : `/plaza?tab=${tab.value}`}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            tab.active
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          }`}
        >
          {tab.label}
          <span className={`text-xs ${tab.active ? "text-primary-foreground/80" : "text-muted-foreground/70"}`}>
            {tab.count}
          </span>
        </Link>
      ))}
    </div>
  );
}
