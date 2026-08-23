import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Radar, ArrowRight, MapPin, Newspaper } from "lucide-react";
import { getAllRadarIssuesSafe } from "@/lib/supabase/data-service";

export async function RadarPreview() {
  const issues = await getAllRadarIssuesSafe();
  // Latest issue first
  const sorted = [...issues].sort((a, b) => (b.issue ?? 0) - (a.issue ?? 0));
  const latest = sorted[0];
  if (!latest) return null;

  // Take up to 3 items
  const topItems = latest.items.slice(0, 3);

  return (
    <section className="py-10 sm:py-14">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Radar className="h-5 w-5 text-amber-500" />
            <h2 className="text-xl sm:text-2xl font-bold">OPC 雷达</h2>
            <Badge variant="outline" className="text-xs ml-1">
              第 {latest.issue} 期
            </Badge>
          </div>
          <Link
            href="/radar"
            className="text-sm text-primary font-medium hover:underline flex items-center gap-1 shrink-0"
          >
            往期回顾 <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <Card className="border-border/50 hover:border-primary/20 transition-colors">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center gap-3 mb-3">
              <h3 className="font-bold text-lg">{latest.title}</h3>
              <span className="text-xs text-muted-foreground">{latest.date}</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              {latest.summary}
            </p>
            {topItems.length > 0 && (
              <div className="space-y-2.5">
                {topItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-sm border-l-2 border-amber-500/30 pl-3 py-0.5 hover:border-amber-500/60 transition-colors"
                  >
                    <Newspaper className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-foreground/90">{item.title}</span>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        {item.source && <span>{item.source}</span>}
                        {item.city && (
                          <span className="flex items-center gap-0.5">
                            <MapPin className="h-3 w-3" />
                            {item.city}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
