import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AiDataLoopPanel } from "@/components/home/ai-data-loop-panel";
import { CommunityCityChart } from "@/components/home/community-city-chart";
import { AgentLiveDemo } from "@/components/home/agent-live-demo";
import { AgentActivityFeed } from "@/components/home/agent-activity-feed";
import { AiAgentBrain } from "@/components/home/ai-agent-brain";
import { DataLoopFull } from "@/components/home/data-loop-full";
import { BrandStory } from "@/components/home/brand-story";
import { HotProducts } from "@/components/home/hot-products";
import { RadarPreview } from "@/components/home/radar-preview";
import { PageTransition } from "@/components/navigation/page-transition";
import {
  Building2,
  Sparkles,
  Radar,
  MessageSquare,
  ArrowRight,
  MapPin,
  Rocket,
  Search,
  UserCheck,
} from "lucide-react";

type HomeStats = {
  communities: number;
  cities: number;
  products: number;
  news: number;
};

const FALLBACK_STATS: HomeStats = {
  communities: 66,
  cities: 24,
  products: 120,
  news: 274,
};

async function fetchCount(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const j = await res.json();
    return typeof j.count === "number" ? j.count : null;
  } catch {
    return null;
  }
}

async function fetchHomeStats(): Promise<HomeStats> {
  // Same-origin by default; override via NEXT_PUBLIC_HOME_STATS_BASE_URL for
  // local dev against a separate API server (audit 3.4 — never hardcode
  // localhost in product code).
  const base = process.env.NEXT_PUBLIC_HOME_STATS_BASE_URL ?? "";
  const [c, p, n] = await Promise.all([
    fetchCount(`${base}/api/communities?count=1`),
    fetchCount(`${base}/api/products?count=1`),
    fetchCount(`${base}/api/news?count=1`),
  ]);
  return {
    communities: c ?? FALLBACK_STATS.communities,
    products: p ?? FALLBACK_STATS.products,
    news: n ?? FALLBACK_STATS.news,
    cities: FALLBACK_STATS.cities,
  };
}

const homeEntries = [
  { title: "社区入驻", desc: "66+ OPC 社区", href: "/communities", icon: Building2, gradient: "from-emerald-500 to-teal-600" },
  { title: "创业者广场", desc: "120+ 款产品", href: "/plaza", icon: Sparkles, gradient: "from-fuchsia-500 to-pink-600" },
  { title: "OPC 雷达", desc: "每周行业周报", href: "/radar", icon: Radar, gradient: "from-amber-500 to-orange-600" },
  { title: "AI 助手", desc: "智能对话 × 数据发现", href: "/chat", icon: MessageSquare, gradient: "from-sky-500 to-cyan-600" },
];

export default async function HomePage() {
  const stats = await fetchHomeStats();

  return (
    <PageTransition>
    <div className="flex flex-col">
      {/* ============================================================
          Hero — 对标 opcquan.com "621 社区 · 82 城市" 巨型数字
          ============================================================ */}
      <section className="relative overflow-hidden py-14 md:py-24">
        <div className="absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-cyan-500/5" />
          <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-cyan-500/5 rounded-full blur-3xl" />
        </div>
        <div className="container mx-auto px-4 text-center">
          {/* Tagline pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs sm:text-sm font-medium mb-6 border border-primary/20">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            AI Agent + 人工审核 · 数据闭环
          </div>

          {/* Main headline */}
          <h1 className="text-3xl sm:text-5xl md:text-7xl font-black tracking-tight mb-6 leading-[1.1] max-w-4xl mx-auto">
            OPC 创业者，在这里连接、
            <br className="hidden sm:block" />
            <span className="bg-gradient-to-r from-primary via-violet-500 to-cyan-500 bg-clip-text text-transparent">
              让世界看见
            </span>
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground mb-8 max-w-2xl mx-auto leading-relaxed">
            收录{" "}
            <span className="font-semibold text-foreground">{stats.communities}+</span>{" "}
            个 OPC 社区、{stats.cities} 座城市、{" "}
            <span className="font-semibold text-foreground">{stats.products}+</span>{" "}
            款产品，
            <br className="hidden md:block" />
            AI Agent 实时发现 + 人工审核上架，打造人机共生的创业生态
          </p>

          {/* Giant stat chips — opcquan.com style */}
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 mb-10">
            <GiantStat value={stats.communities} label="个 OPC 社区" gradient="from-emerald-500 to-teal-600" />
            <GiantStat value={stats.cities} label="个城市" gradient="from-sky-500 to-blue-600" />
            <GiantStat value={stats.products} label="款产品" gradient="from-fuchsia-500 to-pink-600" />
            <GiantStat value={stats.news} label="条资讯" gradient="from-amber-500 to-orange-600" />
          </div>

          {/* Trust subtitle — opcquan.com style */}
          <p className="text-sm text-muted-foreground mt-2 mb-6">
            每一条社区信息都经过人工核实，不是爬虫，不是复制粘贴
          </p>

          {/* CTA buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" className="rounded-full px-8 text-base shadow-lg shadow-primary/25" asChild>
              <Link href="/communities">
                <Search className="h-4 w-4 mr-2" />
                找到我的社区
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="rounded-full px-8 text-base" asChild>
              <Link href="/register">
                <UserCheck className="h-4 w-4 mr-2" />
                认证创业者
              </Link>
            </Button>
          </div>

          {/* Uncertainty link — opcquan.com style */}
          <p className="text-sm text-muted-foreground mt-4">
            不确定？先看看{" "}
            <Link href="/communities" className="text-primary hover:underline font-medium">
              全国 OPC 社区的分布
            </Link>
          </p>
        </div>
      </section>

      {/* ============================================================
          三大动作 — 对标 opcquan.com "三个动作，开启创业新阶段"
          ============================================================ */}
      <section className="py-10 sm:py-14 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">三个动作，开启创业新阶段</h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              一人公司创业者只需三步，让世界看见你
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <ThreeStepCard
              step="01"
              icon={MapPin}
              title="找到你的社区"
              desc="浏览全国 OPC 社区地图，找到最适合你的城市和同行圈子。"
              href="/communities"
              action="浏览全国社区 →"
            />
            <ThreeStepCard
              step="02"
              icon={UserCheck}
              title="认证成为创业者"
              desc="注册认证，展示你的项目，获得认证标识，进入行业推荐视野。"
              href="/register"
              action="申请认证 →"
            />
            <ThreeStepCard
              step="03"
              icon={Rocket}
              title="发布产品，被看见"
              desc="发布你的产品到广场，与真实创业者连接、找到合作机会。"
              href="/plaza"
              action="进入创业广场 →"
            />
          </div>
        </div>
      </section>

      <HotProducts />

      {/* 4 Major Entry Cards */}
      <section className="py-8 sm:py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {homeEntries.map((e) => {
              const Icon = e.icon;
              return (
                <Link key={e.title} href={e.href} className="group block">
                  <Card className="h-full hover:shadow-xl transition-all duration-300 border-border/50 hover:border-primary/30 overflow-hidden bg-card">
                    <CardContent className="p-4 sm:p-5">
                      <div className={`inline-flex p-2.5 rounded-lg bg-gradient-to-br ${e.gradient} text-white mb-3`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="font-bold text-base mb-1 group-hover:text-primary transition-colors">{e.title}</h3>
                      <p className="text-xs text-muted-foreground mb-3">{e.desc}</p>
                      <div className="flex items-center text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                        进入 <ArrowRight className="h-3 w-3 ml-1" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI 数据闭环 + 城市分布 + 实时活动流 */}
      <section className="py-8 sm:py-10 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="mb-6">
            <h2 className="text-xl sm:text-2xl font-bold mb-1">AI 数据闭环</h2>
            <p className="text-sm text-muted-foreground">
              Agent 自动发现 + 人工审核 · 数据透明可追溯
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <AiDataLoopPanel
                products={stats.products}
                news={stats.news}
                communities={stats.communities}
              />
            </div>
            <div className="flex flex-col gap-4">
              <AgentActivityFeed />
              <CommunityCityChart />
            </div>
          </div>
        </div>
      </section>

      {/* AI Agent 大脑 — 多 Agent 协同可视化 */}
      <section className="py-10 sm:py-14">
        <div className="container mx-auto px-4">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-bold mb-2">AI Agent 大脑</h2>
            <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
              4 个专业化 Agent 协同工作 · 从数据爬取到质量审核的全链路 AI 编排
            </p>
          </div>
          <AiAgentBrain />
        </div>
      </section>

      {/* 完整数据闭环 — 6 阶段管线 */}
      <section className="py-10 sm:py-14 bg-muted/30">
        <div className="container mx-auto px-4">
          <DataLoopFull />
        </div>
      </section>

      {/* Brand Story — 信任与社会证明 */}
      <section className="py-10 sm:py-14">
        <div className="container mx-auto px-4">
          <BrandStory />
        </div>
      </section>

      <RadarPreview />

      {/* Agent live demo + CTA */}
      <section className="py-10 sm:py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <AgentLiveDemo />
            <div className="rounded-xl border bg-card p-6 sm:p-8">
              <h2 className="text-xl sm:text-2xl font-bold mb-3">加入 OPC Group</h2>
              <p className="text-sm sm:text-base text-muted-foreground mb-6 leading-relaxed">
                成为认证创业者，入驻社区，展示你的产品，获取行业资源。
                <br />
                AI Agent 与你协同，让数据流动起来。
              </p>
              <div className="flex flex-wrap gap-3">
                <Button size="lg" asChild>
                  <Link href="/chat">
                    <MessageSquare className="h-4 w-4 mr-2" />
                    AI 助手
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/communities">
                    <Building2 className="h-4 w-4 mr-2" />
                    浏览社区
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
    </PageTransition>
  );
}

function StatChip({ icon, value, label }: { icon: string; value: number; label: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-1.5 text-sm">
      <span aria-hidden>{icon}</span>
      <span className="font-semibold tabular-nums">{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

/** Giant number stat — opcquan.com "621" style */
function GiantStat({ value, label, gradient }: { value: number; label: string; gradient: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-3">
      <div className={`text-4xl sm:text-5xl md:text-6xl font-black tabular-nums bg-gradient-to-br ${gradient} bg-clip-text text-transparent leading-none mb-1`}>
        {value}
      </div>
      <div className="text-xs sm:text-sm text-muted-foreground font-medium">{label}</div>
    </div>
  );
}

/** Three-step action card — opcquan.com "三个动作" style */
function ThreeStepCard({
  step,
  icon: Icon,
  title,
  desc,
  href,
  action,
}: {
  step: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  href: string;
  action: string;
}) {
  return (
    <Link href={href} className="group block">
      <Card className="h-full hover:shadow-xl transition-all duration-300 border-border/50 hover:border-primary/30 overflow-hidden bg-card relative">
        <CardContent className="p-6 sm:p-7">
          <div className="flex items-start gap-4">
            <div className="text-4xl sm:text-5xl font-black text-muted-foreground/15 leading-none shrink-0">{step}</div>
            <div className="flex-1">
              <div className="inline-flex p-2.5 rounded-xl bg-primary/10 text-primary mb-3">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold mb-2 group-hover:text-primary transition-colors">{title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">{desc}</p>
              <span className="inline-flex items-center text-sm text-primary font-medium group-hover:gap-2 transition-all">
                {action}
                <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
