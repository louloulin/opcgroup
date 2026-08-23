import { safeVenues } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Sparkles, UserPlus, Bot } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic";

const typeLabel: Record<string, string> = {
  coworking: "联合办公", library: "图书馆", cafe: "咖啡馆", "hotel-office": "酒店办公",
  "university-incubator": "大学孵化器", private: "私宅办公",
};



export const metadata: Metadata = pageMetadata({
  title: "OPC 场地",
  description: "联合办公、图书馆、咖啡馆、大学孵化器、酒店办公 — 一人公司远程工作场地库。",
  path: "/venues",
});

export default async function VenuesPage() {
  const venues = await safeVenues();

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3"><MapPin className="h-9 w-9"/>OPC 场地</h1>
        <p className="text-muted-foreground mt-2">联合办公 · 图书馆 · 咖啡馆 · 大学孵化器 · 酒店办公</p>
      </div>

      {venues.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="暂无场地"
          description="OPC 场地库正在收集。你可以推荐一处场地，或让 AI Agent 自动抓取并提交。"
          primary={{ label: "推荐场地", href: "/register", icon: UserPlus }}
          secondary={{ label: "AI Agent 接入", href: "/agents", icon: Bot, variant: "outline" }}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {venues.map((v) => (
            <Card key={v.id} className="hover:shadow-md transition">
              <CardHeader>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <Badge variant="outline">{typeLabel[v.type ?? ""] ?? v.type ?? ""}</Badge>
                  <Badge variant="secondary">{v.city}</Badge>
                  {v.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                </div>
                <CardTitle className="text-base leading-snug">{v.name}</CardTitle>
                {v.address && <p className="text-xs text-muted-foreground mt-1">{v.address}</p>}
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm line-clamp-3 text-muted-foreground">{v.description || "—"}</p>
                <div className="flex gap-2 text-xs text-muted-foreground flex-wrap">
                  {(v.capacity ?? 0) > 0 && <span>{v.capacity ?? 0} 人</span>}
                  {v.price_range && <span>· {v.price_range}</span>}
                </div>
                {(v.amenities ?? []).length > 0 && (
                  <div className="flex gap-1 flex-wrap pt-1">
                    {(v.amenities ?? []).slice(0, 5).map((a) => <Badge key={a} variant="outline" className="text-xs">{a}</Badge>)}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
