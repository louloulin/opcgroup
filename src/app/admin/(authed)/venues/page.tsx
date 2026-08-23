import Link from "next/link";
import { EmptyState } from "@/components/admin/empty-state";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Sparkles, MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

async function loadVenues() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("venues").select("id,name,city,type,capacity,price_range,ai_extracted,source").order("created_at", { ascending: false }).limit(100);
  return data ?? [];
}

export default async function AdminVenuesPage() {
  const venues = await loadVenues();
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><MapPin className="h-7 w-7"/>场地</h1>
        <p className="text-muted-foreground mt-1">联合办公 · 咖啡馆 · 大学孵化器 · 图书馆</p></div>
        <Button asChild><Link href="/admin/content/venues/new"><Plus className="h-4 w-4 mr-1"/>新增</Link></Button>
      </div>
      {venues.length === 0 ? (
        <EmptyState kind="mappin" message="暂无场地" />
      ) : (
        <div className="grid gap-3">
          {venues.map((v) => (
            <Card key={v.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant="outline">{v.type}</Badge>
                      <Badge variant="secondary">{v.city}</Badge>
                      {(v.capacity ?? 0) > 0 && <Badge variant="outline">{v.capacity ?? 0} 人</Badge>}
                      {v.price_range && <Badge variant="outline">{v.price_range}</Badge>}
                      {v.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                    </div>
                    <CardTitle className="text-base">{v.name}</CardTitle>
                  </div>
                  <Button asChild size="sm" variant="outline"><Link href={`/admin/content/venues/${v.id}`}>编辑</Link></Button>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
