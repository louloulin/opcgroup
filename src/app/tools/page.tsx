import { safeTools } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wrench, Sparkles, ExternalLink, UserPlus, Bot } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic";

const categoryLabel: Record<string, string> = {
  productivity: "效率", dev: "开发", design: "设计", writing: "写作", overseas: "出海",
  marketing: "营销", finance: "财务", communication: "协作", ai: "AI", analytics: "分析", other: "其他",
};



export const metadata: Metadata = pageMetadata({
  title: "独立开发工具",
  description: "效率 / 开发 / 设计 / 写作 / 出海 / 营销 / 协作 / AI / 分析 — 一人公司独立开发者精选工具库。",
  path: "/tools",
});

export default async function ToolsPage() {
  const tools = await safeTools();

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3"><Wrench className="h-9 w-9"/>独立开发工具</h1>
        <p className="text-muted-foreground mt-2">效率 · 开发 · 设计 · 写作 · 出海 · 营销 · 协作 · AI · 分析</p>
      </div>

      {tools.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="暂无工具"
          description="独立开发工具库正在收集。你可以推荐一个工具，或让 AI Agent 自动抓取并提交。"
          primary={{ label: "推荐工具", href: "/register", icon: UserPlus }}
          secondary={{ label: "AI Agent 接入", href: "/agents", icon: Bot, variant: "outline" }}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.map((t) => (
            <Card key={t.id} className="hover:shadow-md transition">
              <CardHeader>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <Badge variant="outline">{categoryLabel[t.category] ?? t.category}</Badge>
                  {t.pricing && <Badge variant="secondary">{t.pricing}</Badge>}
                  {t.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                </div>
                <CardTitle className="text-base leading-snug">{t.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm line-clamp-3 text-muted-foreground">{t.description || "—"}</p>
                {t.platforms.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {t.platforms.slice(0, 5).map((p) => <Badge key={p} variant="outline" className="text-xs">{p}</Badge>)}
                  </div>
                )}
                <a href={t.url} target="_blank" rel="noreferrer" className="text-xs text-primary inline-flex items-center gap-1">访问 <ExternalLink className="h-3 w-3"/></a>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
