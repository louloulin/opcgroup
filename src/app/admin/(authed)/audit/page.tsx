import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollText, Filter, X } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

type AuditRow = {
  id: string;
  actor: string | null;
  action: string;
  target_table: string | null;
  target_id: string | null;
  payload: unknown;
  at: string;
  users?: { email?: string; display_name?: string } | { email?: string; display_name?: string }[] | null;
};

type SearchParams = {
  actor?: string;
  action?: string;
  target?: string;
  since?: string; // YYYY-MM-DD
  until?: string; // YYYY-MM-DD
  page?: string;
};

async function loadAudit(filters: SearchParams) {
  const admin = getAdminClient();
  if (!admin) return { rows: [] as AuditRow[], total: 0, page: 1, pageSize: PAGE_SIZE, allActions: [] as string[], allTables: [] as string[] };

  let q = admin
    .from("audit_log")
    .select("id,actor,action,target_table,target_id,payload,at,users(email,display_name)", { count: "exact" })
    .order("at", { ascending: false });

  if (filters.actor) q = q.ilike("actor", `%${filters.actor}%`);
  if (filters.action) q = q.eq("action", filters.action);
  if (filters.target) q = q.ilike("target_table", `%${filters.target}%`);
  if (filters.since) q = q.gte("at", `${filters.since}T00:00:00.000Z`);
  if (filters.until) q = q.lt("at", `${filters.until}T23:59:59.999Z`);

  const page = Math.max(1, Number(filters.page) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  q = q.range(from, to);

  const { data, count } = await q;
  const rows = (data ?? []) as unknown as AuditRow[];

  // Distinct action / table for filter dropdowns (cheap because audit_log is small)
  const { data: aRows } = await admin.from("audit_log").select("action").limit(500);
  const { data: tRows } = await admin.from("audit_log").select("target_table").limit(500);
  const allActions = Array.from(new Set((aRows ?? []).map((r) => r.action).filter(Boolean))).sort();
  const allTables = Array.from(new Set((tRows ?? []).map((r) => r.target_table).filter((v): v is string => Boolean(v)))).sort();

  return { rows, total: count ?? rows.length, page, pageSize: PAGE_SIZE, allActions, allTables };
}

const actionVariant: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
  approve: "default",
  reject: "destructive",
  insert: "secondary",
  update: "outline",
  delete: "destructive",
  run: "outline",
  login: "secondary",
  logout: "outline",
};

function buildHref(current: SearchParams, patch: Partial<SearchParams>): string {
  const merged = { ...current, ...patch };
  // Drop undefined / empty
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const q = params.toString();
  return q ? `/admin/audit?${q}` : "/admin/audit";
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const { rows, total, page, pageSize, allActions, allTables } = await loadAudit(sp);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasFilter = !!(sp.actor || sp.action || sp.target || sp.since || sp.until);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><ScrollText className="h-7 w-7"/>审计日志</h1>
          <p className="text-muted-foreground mt-1">所有管理员操作 · 每次批准 / 拒绝 / CRUD 都留痕</p>
        </div>
        {hasFilter && (
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/audit"><X className="h-3 w-3 mr-1"/>清除筛选</Link>
          </Button>
        )}
      </div>

      {/* Filter bar */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Filter className="h-4 w-4"/>筛选条件</CardTitle>
          <CardDescription>共 {total} 条记录 · 第 {page} / {totalPages} 页</CardDescription>
        </CardHeader>
        <CardContent>
          <form action="/admin/audit" method="GET" className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label htmlFor="actor" className="text-xs">操作者</Label>
              <Input id="actor" name="actor" defaultValue={sp.actor ?? ""} placeholder="actor id 或 email" className="h-9" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="action" className="text-xs">动作</Label>
              <select id="action" name="action" defaultValue={sp.action ?? ""} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                <option value="">（全部）</option>
                {allActions.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="target" className="text-xs">目标表</Label>
              <select id="target" name="target" defaultValue={String(sp.target ?? "")} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                <option value="">（全部）</option>
                {allTables.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="since" className="text-xs">开始日期</Label>
              <Input id="since" name="since" type="date" defaultValue={sp.since ?? ""} className="h-9" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="until" className="text-xs">结束日期</Label>
              <Input id="until" name="until" type="date" defaultValue={sp.until ?? ""} className="h-9" />
            </div>
            <div className="md:col-span-5 flex gap-2">
              <Button type="submit" size="sm">应用筛选</Button>
              <Button type="submit" variant="ghost" size="sm" asChild>
                <Link href="/admin/audit">重置</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Results */}
      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">没有匹配的审计记录</div>
          ) : (
            <div className="divide-y">
              {rows.map((l) => {
                const actor = Array.isArray(l.users) ? l.users[0] : l.users;
                const target = l.target_table ? `${l.target_table}/${String(l.target_id).slice(0, 12)}` : "—";
                return (
                  <div key={l.id} className="px-4 py-3 grid grid-cols-12 items-center gap-3 text-sm">
                    <div className="col-span-2"><Badge variant={actionVariant[l.action] ?? "outline"} className="w-20 justify-center">{l.action}</Badge></div>
                    <div className="col-span-2 font-mono text-xs text-muted-foreground">{new Date(l.at).toLocaleString("zh-CN")}</div>
                    <div className="col-span-3 text-muted-foreground truncate">{target}</div>
                    <div className="col-span-3 text-xs text-muted-foreground truncate">{actor?.email ?? l.actor?.slice(0, 8) ?? "—"}</div>
                    <div className="col-span-2 text-xs font-mono text-muted-foreground/70 truncate text-right" title={l.actor ?? ""}>{(l.actor ?? "").slice(0, 12)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          <Button variant="outline" size="sm" asChild>
            <Link href={buildHref(sp, { page: String(Math.max(1, page - 1)) })}>‹ 上一页</Link>
          </Button>
          <span className="text-muted-foreground">第 {page} / {totalPages} 页</span>
          <Button variant="outline" size="sm" asChild>
            <Link href={buildHref(sp, { page: String(Math.min(totalPages, page + 1)) })}>下一页 ›</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
