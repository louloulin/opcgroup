import Link from "next/link";
import { EmptyState } from "@/components/admin/empty-state";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, Rocket, Plus } from "lucide-react";
import { EditItemActions } from "@/components/admin/edit-item-dialog";

export const dynamic = "force-dynamic";

const EDIT_FIELDS = [
  { key: "name", label: "名称", type: "text" as const },
  { key: "description", label: "描述", type: "textarea" as const },
  { key: "author", label: "作者", type: "text" as const },
  { key: "category", label: "分类", type: "text" as const },
  { key: "image", label: "图片URL", type: "text" as const },
];

async function loadProducts() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("products").select("*").order("created_at", { ascending: false }).limit(100);
  return data ?? [];
}

export default async function AdminProductsPage() {
  const items = await loadProducts();
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Rocket className="h-7 w-7"/>广场 · 产品</h1>
          <p className="text-muted-foreground mt-1">{items.length} 条产品记录</p>
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState kind="package" message="暂无产品" />
      ) : (
        <div className="grid gap-3">
          {items.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {p.category && <Badge variant="outline">{p.category}</Badge>}
                      {p.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                      {p.source && <Badge variant="outline" className="font-mono text-xs">{p.source}</Badge>}
                    </div>
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    {p.author && <p className="text-xs text-muted-foreground mt-1">by {p.author}</p>}
                  </div>
                  <EditItemActions table="products" id={p.id} fields={EDIT_FIELDS} values={p} />
                </div>
              </CardHeader>
              {p.description && (
                <CardContent><p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p></CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
