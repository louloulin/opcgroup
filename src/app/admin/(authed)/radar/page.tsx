import { getAdminClient } from "@/lib/supabase/admin";
import { EmptyState } from "@/components/admin/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Radar } from "lucide-react";

export const dynamic = "force-dynamic";

async function loadRadar() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("radar_issues").select("id,title,issue,date,summary,source,created_at").order("issue", { ascending: false }).limit(100);
  return data ?? [];
}

export default async function AdminRadarPage() {
  const items = await loadRadar();
  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Radar className="h-7 w-7"/>雷达</h1>
      <p className="text-muted-foreground mt-1">政策 / 平台变动 / 风险信号</p></div>
      {items.length === 0 ? (
        <EmptyState kind="radar" message="暂无雷达条目" />
      ) : (
        <div className="grid gap-3">
          {items.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <Badge variant="default">第 {r.issue} 期</Badge>
                  <Badge variant="outline">{r.date}</Badge>
                  {r.source && <Badge variant="outline" className="font-mono text-xs">{r.source}</Badge>}
                </div>
                <CardTitle className="text-base">{r.title}</CardTitle>
                {r.summary && <p className="text-sm text-muted-foreground mt-2">{r.summary}</p>}
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
