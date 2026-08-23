import { getAdminClient } from "@/lib/supabase/admin";
import { EmptyState } from "@/components/admin/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Sparkles, MapPin, Users } from "lucide-react";
import { EditItemActions } from "@/components/admin/edit-item-dialog";

export const dynamic = "force-dynamic";

const EDIT_FIELDS = [
  { key: "name", label: "名称", type: "text" as const },
  { key: "city", label: "城市", type: "text" as const },
  { key: "summary", label: "摘要", type: "textarea" as const },
  { key: "address", label: "地址", type: "text" as const },
  { key: "image", label: "图片URL", type: "text" as const },
];

async function loadCommunities() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("communities").select("*").order("created_at", { ascending: false }).limit(200);
  return data ?? [];
}

export default async function AdminCommunitiesPage() {
  const items = await loadCommunities();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Building2 className="h-7 w-7"/>社区</h1>
        <p className="text-muted-foreground mt-1">{items.length} 条社区记录</p>
      </div>
      {items.length === 0 ? (
        <EmptyState kind="users" message="暂无社区" />
      ) : (
        <div className="grid gap-3">
          {items.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {c.city && <Badge variant="outline" className="gap-1"><MapPin className="h-3 w-3"/>{c.city}</Badge>}
                      {c.capacity && c.capacity > 0 && <Badge variant="outline" className="gap-1"><Users className="h-3 w-3"/>{c.capacity}工位</Badge>}
                      {c.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                      {c.source && <Badge variant="outline" className="font-mono text-xs">{c.source}</Badge>}
                    </div>
                    <CardTitle className="text-base">{c.name}</CardTitle>
                  </div>
                  <EditItemActions table="communities" id={c.id} fields={EDIT_FIELDS} values={c} />
                </div>
              </CardHeader>
              {(c.summary || c.description) && (
                <CardContent><p className="text-sm text-muted-foreground line-clamp-2">{c.summary || c.description}</p></CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
