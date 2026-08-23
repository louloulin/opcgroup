import Link from "next/link";
import { Rss, ChevronRight, Zap } from "lucide-react";
import { getAllRadarIssuesSafe } from "@/lib/supabase/data-service";

export async function RadarSidebarNav() {
  const issues = await getAllRadarIssuesSafe();
  const sorted = [...issues].sort((a, b) => (b.issue ?? 0) - (a.issue ?? 0));
  const latest = sorted[0];

  // Group by year-month
  const groups: Record<string, typeof sorted> = {};
  for (const issue of sorted) {
    // date format: "2026年7月11日" or similar
    const d = issue.date || "";
    const match = d.match(/(\d{4})年(\d{1,2})月/);
    const key = match ? `${match[1]}年${match[2]}月` : "其他";
    if (!groups[key]) groups[key] = [];
    groups[key].push(issue);
  }

  return (
    <aside className="w-56 shrink-0">
      <div className="sticky top-20">
        {/* Brand header */}
        <Link href="/radar" className="block mb-4 group">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black tracking-widest text-muted-foreground/50">RADAR</span>
          </div>
          <div className="text-sm font-bold mt-1 group-hover:text-primary transition-colors">
            OPC 雷达 · 情报归档
          </div>
        </Link>

        {/* Latest issue highlight */}
        {latest && (
          <Link
            href={`/radar/${latest.id}`}
            className="block mb-4 p-3 rounded-lg bg-primary/5 border border-primary/10 hover:bg-primary/10 transition-colors"
          >
            <div className="flex items-center gap-1 text-xs text-primary font-medium mb-1">
              <Zap className="h-3 w-3" />
              最新一期
            </div>
            <div className="text-sm font-bold">
              {latest.date?.match(/(\d+)月·(\d+)/)?.[0] ||
                latest.date?.replace(/\d{4}年/, "").replace(/日/, "") ||
                `第${latest.issue}期`}
            </div>
          </Link>
        )}

        {/* Year-Month accordion list */}
        <nav className="space-y-1">
          {Object.entries(groups).map(([monthKey, monthIssues]) => (
            <details key={monthKey} className="group" open={Object.keys(groups).indexOf(monthKey) === 0}>
              <summary className="flex items-center justify-between px-2 py-1.5 text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground rounded-md list-none">
                <span>{monthKey}</span>
                <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
              </summary>
              <div className="ml-2 space-y-0.5 mt-0.5">
                {monthIssues.map((issue) => {
                  // Extract short label like "7月·9" or "第9期"
                  const dateMatch = issue.date?.match(/(\d+)月(\d+)日/);
                  const shortLabel = dateMatch
                    ? `${dateMatch[1]}月·${dateMatch[2]}`
                    : `第${issue.issue}期`;
                  const dateNum = dateMatch
                    ? `${dateMatch[1]}/${dateMatch[2]}`
                    : "";

                  return (
                    <Link
                      key={issue.id}
                      href={`/radar/${issue.id}`}
                      className="flex items-center justify-between px-2 py-1 text-sm rounded-md hover:bg-muted transition-colors group/link"
                    >
                      <span className="text-foreground/80 group-hover/link:text-primary transition-colors truncate">
                        {shortLabel}
                      </span>
                      {dateNum && (
                        <span className="text-xs text-muted-foreground/50 shrink-0 ml-2">
                          {dateNum}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </details>
          ))}
        </nav>

        {/* RSS */}
        <div className="pt-3 mt-3 border-t">
          <a
            href="/api/radar/rss"
            className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground rounded-md transition-colors"
          >
            <Rss className="h-3.5 w-3.5 text-orange-500" />
            RSS 订阅
          </a>
        </div>
      </div>
    </aside>
  );
}
