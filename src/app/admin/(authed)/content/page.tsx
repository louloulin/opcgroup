import { getAdminClient } from "@/lib/supabase/admin";
import { requireUser, AuthError } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Database, Plus, Sparkles, ExternalLink } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const TABLES = [
  { key: "communities",  label: "社区",  icon: "🏘️", desc: "联合办公 / 孵化器" },
  { key: "products",     label: "产品",  icon: "🚀", desc: "独立开发者产品" },
  { key: "news",         label: "资讯",  icon: "📰", desc: "OPC 生态报道" },
  { key: "events",       label: "赛事",  icon: "📅", desc: "Meetup / Hackathon" },
  { key: "tools",        label: "工具",  icon: "🛠️", desc: "开发 / 效率工具" },
  { key: "venues",       label: "场地",  icon: "📍", desc: "联合办公 / 咖啡馆" },
  { key: "radar",         label: "雷达",  icon: "📡", desc: "政策 / 平台 / 风险" },
] as const;

async function loadStats(): Promise<Record<string, { total: number; ai: number; recent: number }>> {
  const admin = getAdminClient();
  const out: Record<string, { total: number; ai: number; recent: number }> = {};
  if (!admin) return out;
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  for (const t of TABLES) {
    try {
      const { count: total } = await (admin.from(t.key as never) as any).select("id", { head: true, count: "exact" });
      const { count: ai } = t.key === "radar"
        ? await admin.from("radar_issues").select("id", { head: true, count: "exact" }).eq("ai_extracted", true)
        : await (admin.from(t.key as never) as any).select("id", { head: true, count: "exact" }).eq("ai_extracted", true);
      const { count: recent } = await (admin.from(t.key as never) as any).select("id", { head: true, count: "exact" }).gte("created_at", since);
      out[t.key] = { total: total ?? 0, ai: ai ?? 0, recent: recent ?? 0 };
    } catch {
      out[t.key] = { total: 0, ai: 0, recent: 0 };
    }
  }
  return out;
}

export default async function ContentPage() {
  try {
    await requireUser("editor");
  } catch (e) {
    if (e instanceof AuthError) redirect("/admin/login");
    throw e;
  }

  const stats = await loadStats();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Database className="h-7 w-7" />内容管理</h1>
        <p className="text-muted-foreground mt-1">7 个内容表的统一入口 · 点击进入对应模块的 CRUD</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>通用 CRUD</CardTitle>
          <CardDescription>
            所有 7 个内容表都通过 <code className="bg-muted px-1 rounded">/api/admin/content/[table]/[id]</code> 提供 PATCH/DELETE。
            各模块的专属页面提供更友好的批量操作。
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {TABLES.map((t) => {
          const s = stats[t.key] || { total: 0, ai: 0, recent: 0 };
          return (
            <Link key={t.key} href={`/admin/${t.key}`} className="group">
              <Card className="h-full hover:shadow-md hover:border-primary/30 transition">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <span className="text-xl">{t.icon}</span>
                        {t.label}
                      </CardTitle>
                      <CardDescription className="mt-1">{t.desc}</CardDescription>
                    </div>
                    <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded bg-muted/30">
                      <p className="text-2xl font-bold">{s.total}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">总数</p>
                    </div>
                    <div className="p-2 rounded bg-violet-500/10">
                      <p className="text-2xl font-bold text-violet-600 dark:text-violet-400">{s.ai}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">AI</p>
                    </div>
                    <div className="p-2 rounded bg-emerald-500/10">
                      <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{s.recent}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">本周</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
