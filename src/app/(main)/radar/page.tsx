import { getAllRadarIssuesSafe } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Radar, Sparkles, ExternalLink, Rss } from "lucide-react";
import { RadarSidebarNav } from "@/components/radar/sidebar-nav";
import Link from "next/link";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "OPC 雷达",
  description: "OPC 雷达周刊，每周精选一人公司行业动态和创业案例",
};

export default async function RadarPage() {
  const issuesWithItems = await getAllRadarIssuesSafe();

  return (
    <div className="flex flex-col">
      <section className="py-12 bg-gradient-to-br from-emerald-500/5 via-background to-green-500/5">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-2">
            <Radar className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">OPC 雷达</h1>
            <Badge variant="secondary">{issuesWithItems.length} 期</Badge>
          </div>
          <p className="text-muted-foreground">每周精选 OPC 行业动态和创业案例</p>
        </div>
      </section>

      <section className="py-8">
        <div className="container mx-auto px-4">
          <div className="flex gap-6">
            {/* Sidebar: Category Navigation */}
            <aside className="hidden lg:block w-48 shrink-0">
              <div className="sticky top-20">
                <RadarSidebarNav />
              </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 min-w-0">
          {issuesWithItems.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <Radar className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>暂无雷达周刊</p>
            </div>
          ) : (
            <div className="space-y-4">
              {issuesWithItems.map((issue) => (
                <Card key={issue.id} className="hover:shadow-lg transition-all duration-300 overflow-hidden">
                  <div className="h-1 bg-gradient-to-r from-emerald-500 to-green-600" />
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Badge>第 {issue.issue} 期</Badge>
                      <span className="text-xs text-muted-foreground">{issue.date}</span>
                    </div>
                    <CardTitle className="text-lg">{issue.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">{issue.summary}</p>
                    {issue.items && issue.items.length > 0 && (
                      <div className="space-y-2 mb-4">
                        {issue.items.slice(0, 3).map((item, i) => (
                          <div key={i} className="text-sm border-l-2 border-primary/30 pl-3 hover:border-primary transition-colors">
                            <span className="font-medium">{item.title}</span>
                            <span className="text-xs text-muted-foreground ml-2">— {item.source} · {item.city}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/radar/${issue.id}`}>阅读完整周刊</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
