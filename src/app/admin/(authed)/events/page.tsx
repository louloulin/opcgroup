import Link from "next/link";
import { EmptyState } from "@/components/admin/empty-state";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Sparkles, Calendar } from "lucide-react";

export const dynamic = "force-dynamic";

async function loadEvents() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("events").select("id,name,type,city,date,url,organizer,tags,ai_extracted,source").order("date", { ascending: false }).limit(100);
  return data ?? [];
}

export default async function AdminEventsPage() {
  const events = await loadEvents();
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Calendar className="h-7 w-7"/>赛事</h1>
        <p className="text-muted-foreground mt-1">meetup · hackathon · conference · demo-day · workshop</p></div>
        <Button asChild><Link href="/admin/content/events/new"><Plus className="h-4 w-4 mr-1"/>新增</Link></Button>
      </div>
      {events.length === 0 ? (
        <EmptyState kind="calendar" message="暂无赛事" />
      ) : (
        <div className="grid gap-3">
          {events.map((e) => (
            <Card key={e.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant="outline">{e.type}</Badge>
                      <Badge variant="secondary">{e.city}</Badge>
                      {e.ai_extracted && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>}
                      {e.source && <Badge variant="outline" className="font-mono text-xs">{e.source}</Badge>}
                    </div>
                    <CardTitle className="text-base">{e.name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{e.date} · {e.organizer ?? "—"}</p>
                  </div>
                  <Button asChild size="sm" variant="outline"><Link href={`/admin/content/events/${e.id}`}>编辑</Link></Button>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
