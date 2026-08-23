import { getNewsSafe } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReportCard } from "@/components/news/report-card";
import { WeeklySignalCard } from "@/components/news/weekly-signal-card";
import { RichText } from "@/components/shared/rich-text";
import { Newspaper, Sparkles, FileText, Zap } from "lucide-react";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { NewsFilter } from "./news-filter";
import { NewsTimelineChart as NewsTimelineClient, type TimelinePoint } from "@/components/charts/news-timeline-chart";

export const metadata: Metadata = {
  title: "资讯",
  description: "OPC 一人公司创业资讯，涵盖政策、融资、工具、案例、科技等领域",
};

function normalizeCategory(c?: string | null): string {
  const v = (c ?? "").trim();
  if (!v) return "综合";
  if (/^(tech|tech_news|technews)$/i.test(v)) return "技术";
  if (/科技/.test(v)) return "科技";
  if (/政策/.test(v)) return "政策";
  if (/税务/.test(v)) return "税务";
  if (/工具/.test(v)) return "工具";
  return v;
}

export default async function NewsPage() {
  const newsItems = await getNewsSafe();
  const normalized = newsItems.map((n) => ({ ...n, _cat: normalizeCategory(n.category) }));
  const counts: Record<string, number> = {};
  // Timeline: group by publish date
  const byDay = new Map<string, number>();
  for (const n of normalized) {
    const d = (n.published_at ?? n.created_at ?? "").slice(0, 10);
    if (!d) continue;
    byDay.set(d, (byDay.get(d) ?? 0) + 1);
  }
  const timeline: TimelinePoint[] = Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, count]) => ({ date: date.slice(5), count }));
  normalized.forEach((n) => { counts[n._cat] = (counts[n._cat] || 0) + 1; });
  const categories = Object.keys(counts).sort();

  return (
    <div className="flex flex-col">
      <section className="py-12 bg-gradient-to-br from-emerald-500/5 via-background to-green-500/5">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-2">
            <Newspaper className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">资讯</h1>
            <Badge variant="secondary">{newsItems.length} 条</Badge>
          </div>
          <p className="text-muted-foreground">OPC 创业资讯，涵盖政策、融资、活动、工具、案例、科技</p>
          <div className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-violet-500" />
            {newsItems.filter((n) => n.ai_extracted).length} 条由 AI Agent 提取
          </div>
        </div>
      </section>

      <NewsFilter categories={categories} counts={counts} />

      <section className="py-8">
        <div className="container mx-auto px-4">
          {normalized.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <Newspaper className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>暂无资讯</p>
            </div>
          ) : (
            <Tabs defaultValue="all" className="w-full">
              <div className="container mx-auto px-4">
                <TabsList className="mb-6">
                  <TabsTrigger value="all" className="gap-1">
                    <Newspaper className="h-4 w-4" />全部资讯
                  </TabsTrigger>
                  <TabsTrigger value="reports" className="gap-1">
                    <FileText className="h-4 w-4" />原创报告
                  </TabsTrigger>
                  <TabsTrigger value="weekly" className="gap-1">
                    <Zap className="h-4 w-4" />Weekly Signal
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="all">
                <div className="container mx-auto px-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {normalized.map((n) => (
                      <a key={n.id} href={`/news/${n.id}`} className="block" data-card-cat={n._cat}>
                        <Card className="hover:shadow-lg transition-all duration-300 overflow-hidden group h-full">
                          {n.image && (
                            <div className="h-40 overflow-hidden">
                              <img src={n.image} alt={n.title || ""} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                            </div>
                          )}
                          <CardHeader className="pb-2">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="outline" className="text-xs">{n._cat}</Badge>
                              {n.ai_extracted && <Badge variant="secondary" className="gap-1 text-xs"><Sparkles className="h-3 w-3"/>AI</Badge>}
                            </div>
                            <CardTitle className="text-base group-hover:text-primary transition-colors line-clamp-2">{n.title}</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{n.summary}</p>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{n.date ? new Date(n.date).toLocaleDateString("zh-CN") : ""}</span>
                              {n.source && <span className="flex items-center gap-1">{n.source}</span>}
                            </div>
                          </CardContent>
                        </Card>
                      </a>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="reports">
                <div className="container mx-auto px-4">
                  {normalized.filter((n) => n._cat === "报告" || n._cat === "REPORT").length === 0 ? (
                    <div className="text-center py-20 text-muted-foreground">
                      <FileText className="h-12 w-12 mx-auto mb-4 opacity-30" />
                      <p>暂无原创报告</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {normalized.filter((n) => n._cat === "报告" || n._cat === "REPORT").map((n) => (
                        <ReportCard key={n.id} title={n.title || ""} summary={n.summary || ""} author={n.source} date={n.date ? new Date(n.date).toLocaleDateString("zh-CN") : ""} image={n.image} category="报告" slug={String(n.id)} />
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="weekly">
                <div className="container mx-auto px-4">
                  {normalized.filter((n) => n._cat === "周刊" || n._cat === "WEEKLY_SIGNAL").length === 0 ? (
                    <div className="text-center py-20 text-muted-foreground">
                      <Zap className="h-12 w-12 mx-auto mb-4 opacity-30" />
                      <p>暂无 Weekly Signal</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {normalized.filter((n) => n._cat === "周刊" || n._cat === "WEEKLY_SIGNAL").map((n) => (
                        <WeeklySignalCard key={n.id} title={n.title || ""} summary={n.summary || ""} date={n.date ? new Date(n.date).toLocaleDateString("zh-CN") : ""} image={n.image} />
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </section>

      {normalized.length > 0 && (
        <section className="py-10 bg-muted/30">
          <div className="container mx-auto px-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><Newspaper className="h-4 w-4" />资讯发布时间线</CardTitle>
              </CardHeader>
              <CardContent>
                <NewsTimelineClient data={timeline} />
              </CardContent>
            </Card>
          </div>
        </section>
      )}
    </div>
  );
}