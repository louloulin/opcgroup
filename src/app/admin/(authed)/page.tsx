import Link from "next/link";
import { unstable_cache, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ListChecks, Database, Newspaper, Rocket, Building2, Radar, Calendar, Wrench, MapPin, Activity, ExternalLink, AlertTriangle, Zap } from "lucide-react";
import { AgentTrigger } from "@/components/admin/agent-trigger";
import { ActivityFeed } from "@/components/admin/activity-feed";
import { TimelineChart, type TimelinePoint } from "@/components/admin/dashboard/timeline-chart";
import { SourceHealth, type SourceHealthRow } from "@/components/admin/dashboard/source-health";

export const dynamic = "force-dynamic";

const _loadCounts = async () => {
  const admin = getAdminClient();
  if (!admin) return null;
  const [review, runs, src, products, news, communities, radar, events, tools, venues] = await Promise.all([
    admin.from("review_queue").select("*", { count: "exact", head: true }).eq("status", "pending"),
    admin.from("agent_runs").select("*", { count: "exact", head: true }),
    admin.from("data_sources").select("*", { count: "exact", head: true }).eq("enabled", true),
    admin.from("products").select("*", { count: "exact", head: true }),
    admin.from("news").select("*", { count: "exact", head: true }),
    admin.from("communities").select("*", { count: "exact", head: true }),
    admin.from("radar_issues").select("*", { count: "exact", head: true }),
    admin.from("events").select("*", { count: "exact", head: true }),
    admin.from("tools").select("*", { count: "exact", head: true }),
    admin.from("venues").select("*", { count: "exact", head: true }),
  ]);
  return {
    review: review.count ?? 0,
    runs: runs.count ?? 0,
    sources: src.count ?? 0,
    products: products.count ?? 0,
    news: news.count ?? 0,
    communities: communities.count ?? 0,
    radar: radar.count ?? 0,
    events: events.count ?? 0,
    tools: tools.count ?? 0,
    venues: venues.count ?? 0,
  };
};
const loadCounts = unstable_cache(_loadCounts, ["admin-dashboard-counts"], { revalidate: 60, tags: ["admin-dashboard"] });

const _loadRecentActivity = async () => {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("agent_runs")
    .select("id,status,started_at,items_fetched,items_persisted,items_deduped,duration_ms,llm_provider")
    .order("started_at", { ascending: false })
    .limit(8);
  return (data ?? []).map((r) => ({
    id: r.id,
    type: "agent_run" as const,
    status: r.status,
    summary: `Agent 运行 — ${r.llm_provider}`,
    detail: `${r.items_fetched ?? 0} 采集 · ${r.items_persisted ?? 0} 入库 · ${r.items_deduped ?? 0} 去重`,
    created_at: r.started_at,
  }));
};
const loadRecentActivity = unstable_cache(_loadRecentActivity, ["admin-dashboard-activity"], { revalidate: 60, tags: ["admin-dashboard"] });

const _loadTimeline = async (): Promise<TimelinePoint[]> => {
  const admin = getAdminClient();
  if (!admin) return [];
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await admin
    .from("agent_runs")
    .select("started_at,items_persisted")
    .gte("started_at", since);
  const buckets = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    buckets.set(d.toISOString().slice(5, 10), 0); // MM-DD
  }
  for (const r of data ?? []) {
    const k = (r.started_at ?? "").slice(5, 10);
    if (buckets.has(k)) buckets.set(k, (buckets.get(k) ?? 0) + (r.items_persisted ?? 0));
  }
  return Array.from(buckets.entries()).map(([date, items]) => ({ date, items }));
};
const loadTimeline = unstable_cache(_loadTimeline, ["admin-dashboard-timeline"], { revalidate: 300, tags: ["admin-dashboard"] });

const _loadSourceHealth = async (): Promise<SourceHealthRow[]> => {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("data_sources")
    .select("id,name,enabled,last_run_status,last_run_at,last_error")
    .order("name")
    .limit(20);
  return (data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    enabled: s.enabled ?? false,
    status: s.last_run_status ?? "never",
    last_run: s.last_run_at,
    last_error: s.last_error,
  }));
};
const loadSourceHealth = unstable_cache(_loadSourceHealth, ["admin-dashboard-source-health"], { revalidate: 120, tags: ["admin-dashboard"] });

export async function refreshDashboard() {
  revalidatePath("/admin");
}

export default async function AdminDashboard() {
  const [user, counts, activity, timeline, sourceHealth] = await Promise.all([
    getCurrentUser(),
    loadCounts(),
    loadRecentActivity(),
    loadTimeline(),
    loadSourceHealth(),
  ]);
  if (!user) return null;
  const greeting = user.role === "admin" ? "超级管理员" : user.role === "editor" ? "编辑" : "访客";

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">仪表盘</h1>
          <p className="text-muted-foreground mt-1">欢迎，{greeting} {user.display_name || user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5"><Activity className="h-3 w-3" />{counts?.sources ?? 0} 数据源</Badge>
          <Badge variant={counts && counts.review > 0 ? "default" : "secondary"} className="gap-1.5">
            <ListChecks className="h-3 w-3" />{counts?.review ?? 0} 待审核
          </Badge>
        </div>
      </div>

      {!counts ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-700"><AlertTriangle className="h-5 w-5"/>Supabase 未配置</CardTitle>
            <CardDescription>检查 .env.local 中的 NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <StatCard icon={<ListChecks className="h-5 w-5"/>} label="待审核" value={counts.review} accent={counts.review > 0 ? "warning" : "default"} href="/admin/review" />
            <StatCard icon={<Rocket className="h-5 w-5"/>} label="广场产品" value={counts.products} href="/admin/products" />
            <StatCard icon={<Newspaper className="h-5 w-5"/>} label="资讯" value={counts.news} href="/admin/news" />
            <StatCard icon={<Building2 className="h-5 w-5"/>} label="社区" value={counts.communities} href="/admin/communities" />
            <StatCard icon={<Activity className="h-5 w-5"/>} label="Agent 运行" value={counts.runs} />
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Agent Quick Run */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Zap className="h-5 w-5 text-violet-500" />AI Agent 快速运行</CardTitle>
                <CardDescription>一键触发数据采集，结果自动进入审核队列</CardDescription>
              </CardHeader>
              <CardContent>
                <AgentTrigger />
              </CardContent>
            </Card>

            {/* Content Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">内容概览</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { label: "赛事", value: counts.events, icon: Calendar, href: "/admin/events" },
                  { label: "工具", value: counts.tools, icon: Wrench, href: "/admin/tools" },
                  { label: "场地", value: counts.venues, icon: MapPin, href: "/admin/venues" },
                  { label: "雷达", value: counts.radar, icon: Radar, href: "/admin/radar" },
                ].map((item) => (
                  <Link key={item.label} href={item.href} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition text-sm">
                    <div className="flex items-center gap-2">
                      <item.icon className="h-4 w-4 text-muted-foreground" />
                      <span>{item.label}</span>
                    </div>
                    <Badge variant="secondary">{item.value}</Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Timeline + Source Health */}
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base"><Activity className="h-5 w-5" />最近 7 天入库趋势</CardTitle>
                <CardDescription>按 agent_runs.items_persisted 聚合</CardDescription>
              </CardHeader>
              <CardContent>
                <TimelineChart data={timeline} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base"><Database className="h-5 w-5" />数据源健康度</CardTitle>
                <CardDescription>前 20 个数据源，按 name 排序</CardDescription>
              </CardHeader>
              <CardContent>
                <SourceHealth sources={sourceHealth} />
              </CardContent>
            </Card>
          </div>

          {/* Activity Feed */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5" />最近活动</CardTitle>
              <CardDescription>最近 8 条 Agent 运行</CardDescription>
            </CardHeader>
            <CardContent>
              <ActivityFeed initialItems={activity} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, accent = "default", href }: { icon: React.ReactNode; label: string; value: number | string; accent?: "default" | "warning"; href?: string }) {
  const card = (
    <Card className={accent === "warning" ? "border-amber-500/40" : ""}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="text-muted-foreground">{icon}</span>
        </div>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}
