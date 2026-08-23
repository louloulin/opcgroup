import Link from "next/link";
import { EmptyState } from "@/components/admin/empty-state";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Sparkles, Wrench } from "lucide-react";

export const dynamic = "force-dynamic";

async function loadTools() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("tools").select("id,name,category,pricing,platforms,url,ai_extracted,source").order("created_at", { ascending: false }).limit(100);
  return data ?? [];
}

export default async function AdminToolsPage() {
  const tools = await loadTools();
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Wrench className="h-7 w-7"/>工具</h1>
        <p className="text-muted-foreground mt-1">独立开发者 / 团队爱用工具聚合</p></div>
        <Button asChild><Link href="/admin/content/tools/new"><Plus className="h-4 w-4 mr-1"/>新增</Link></Button>
      </div>
      {tools.length === 0 ? (
        <EmptyState kind="wrench" message="暂无工具" />
      ) : (
        <div className="grid gap-3">
          {tools.map((t) => (
            <Card key={t.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant="outline">{t.category}</Badge>
                      {t.pricing && <Badge variant="secondary">{t.pricing}</Badge>}
                      {t.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                    </div>
                    <CardTitle className="text-base">{t.name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1 font-mono truncate">{t.url}</p>
                  </div>
                  <Button asChild size="sm" variant="outline"><Link href={`/admin/content/tools/${t.id}`}>编辑</Link></Button>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
