import { getAdminClient } from "@/lib/supabase/admin";
import { EmptyState } from "@/components/admin/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Newspaper, Sparkles } from "lucide-react";
import { EditItemActions } from "@/components/admin/edit-item-dialog";

export const dynamic = "force-dynamic";

const EDIT_FIELDS = [
  { key: "title", label: "标题", type: "text" as const },
  { key: "summary", label: "摘要", type: "textarea" as const },
  { key: "category", label: "分类", type: "text" as const },
  { key: "image", label: "图片URL", type: "text" as const },
];

async function loadNews() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("news").select("*").order("created_at", { ascending: false }).limit(100);
  return data ?? [];
}

export default async function AdminNewsPage() {
  const items = await loadNews();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Newspaper className="h-7 w-7"/>资讯</h1>
        <p className="text-muted-foreground mt-1">{items.length} 条资讯</p>
      </div>
      {items.length === 0 ? (
        <EmptyState kind="newspaper" message="暂无资讯" />
      ) : (
        <div className="grid gap-3">
          {items.map((n) => (
            <Card key={n.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {n.category && <Badge variant="outline">{n.category}</Badge>}
                      {n.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                      {n.source && <Badge variant="outline" className="font-mono text-xs">{n.source}</Badge>}
                    </div>
                    <CardTitle className="text-base line-clamp-2">{n.title}</CardTitle>
                  </div>
                  <EditItemActions table="news" id={n.id} fields={EDIT_FIELDS} values={n} />
                </div>
              </CardHeader>
              {n.summary && (
                <CardContent><p className="text-sm text-muted-foreground line-clamp-2">{n.summary}</p></CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
