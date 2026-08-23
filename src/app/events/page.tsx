import Link from "next/link";
import { safeEvents } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Sparkles, ExternalLink, UserPlus, Bot } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic";

const typeLabel: Record<string, string> = {
  meetup: "Meetup", hackathon: "黑客松", conference: "大会", "demo-day": "Demo Day", workshop: "工作坊", online: "线上",
};



export const metadata: Metadata = pageMetadata({
  title: "OPC 赛事活动",
  description: "OPC 行业 Meetup、黑客松、大会、Demo Day、工作坊 — 一人公司创业者的活动日历。",
  path: "/events",
});

export default async function EventsPage() {
  const events = await safeEvents();

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3"><Calendar className="h-9 w-9"/>OPC 赛事活动</h1>
        <p className="text-muted-foreground mt-2">Meetup · Hackathon · Conference · Demo Day · Workshop</p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="暂无活动"
          description="OPC 赛事活动正在筹备中。你可以人工提交一条活动，或让 AI Agent 通过 /agents 自动抓取并提交。"
          primary={{ label: "人工提交", href: "/register", icon: UserPlus }}
          secondary={{ label: "AI Agent 接入", href: "/agents", icon: Bot, variant: "outline" }}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.map((e) => (
            <Card key={e.id} className="hover:shadow-md transition">
              <CardHeader>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <Badge variant="outline">{typeLabel[e.type] ?? e.type}</Badge>
                  <Badge variant="secondary"><MapPin className="h-3 w-3 mr-1"/>{e.city}</Badge>
                  {e.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                </div>
                <CardTitle className="text-base leading-snug">{e.name}</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">{e.date}{e.end_date ? ` → ${e.end_date}` : ""}</p>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm line-clamp-3 text-muted-foreground">{e.description || "—"}</p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{e.organizer ?? ""}</span>
                  {e.url && <a href={e.url} target="_blank" rel="noreferrer" className="text-primary inline-flex items-center gap-1">报名 <ExternalLink className="h-3 w-3"/></a>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
