import { notFound } from "next/navigation";
import { getRadarIssueByIdSafe } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Metadata } from "next";
import { recordRadarView } from "@/lib/supabase/server-actions";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const issue = await getRadarIssueByIdSafe(id);
  if (!issue) return { title: "雷达周刊" };
  return { title: issue.title };
}

export default async function RadarDetailPage({ params }: Props) {
  const { id } = await params;
  const issue = await getRadarIssueByIdSafe(id);
  if (!issue) notFound();

  await recordRadarView(issue.id);

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <Button variant="ghost" size="sm" className="mb-4" asChild>
        <Link href="/radar">← 返回雷达列表</Link>
      </Button>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <Badge>第 {issue.issue} 期</Badge>
            <span className="text-sm text-muted-foreground">{issue.date}</span>
          </div>
          <h1 className="font-heading text-2xl leading-snug font-medium">{issue.title}</h1>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-muted-foreground leading-relaxed">{issue.summary}</p>

          <div>
            <h2 className="text-lg font-semibold mb-3">本期要点</h2>
            <div className="space-y-3">
              {issue.items.map((item, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                  <span className="text-sm font-bold text-primary mt-0.5">{i + 1}</span>
                  <div>
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {item.source} · {item.city}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
