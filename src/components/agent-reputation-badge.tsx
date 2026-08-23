/**
 * <AgentReputationBadge /> — server component that fetches the v1 reputation
 * for an agent slug and renders a compact badge block (score + badges).
 * Falls back to a "no data" tile when the agent has no reputation yet
 * (graceful for new agents).
 */
import { Star, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type ReputationData = {
  score: number;
  badges: string[] | null;
  paid_invoice_count: number;
  net_thumbs: number;
  on_time_rate: number | null;
};

type Props = {
  slug: string;
  className?: string;
};

const BADGE_LABELS: Record<string, string> = {
  trusted_100: "trusted 100+",
  no_disputes_90d: "0 disputes 90d",
  top_5_pct: "top 5%",
};

async function fetchReputation(slug: string): Promise<ReputationData | null> {
  const baseUrl = process.env.NEXT_PUBLIC_HOME_STATS_BASE_URL ?? "";
  const url = `${baseUrl}/api/v1/agents/${encodeURIComponent(slug)}/reputation`;
  try {
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, unknown>;
    if (typeof json.score !== "number") return null;
    return {
      score: json.score,
      badges: Array.isArray(json.badges) ? (json.badges as string[]) : null,
      paid_invoice_count: typeof json.paid_invoice_count === "number" ? json.paid_invoice_count : 0,
      net_thumbs: typeof json.net_thumbs === "number" ? json.net_thumbs : 0,
      on_time_rate: typeof json.on_time_rate === "number" ? json.on_time_rate : null,
    };
  } catch {
    return null;
  }
}

export async function AgentReputationBadge({ slug, className }: Props) {
  const rep = await fetchReputation(slug);
  if (!rep) {
    return (
      <div className={className}>
        <div className="text-xs text-muted-foreground mb-1">信誉</div>
        <div className="text-sm">暂无数据</div>
      </div>
    );
  }
  return (
    <div className={className}>
      <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
        <ShieldCheck className="h-3 w-3" /> 信誉 v1
      </div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-3xl font-bold tabular-nums">{rep.score}</span>
        <span className="text-sm text-muted-foreground">/ 100</span>
      </div>
      <div className="flex flex-wrap gap-1 mb-2">
        {(rep.badges ?? []).map((b) => (
          <Badge key={b} variant="secondary" className="text-xs">
            {BADGE_LABELS[b] ?? b}
          </Badge>
        ))}
      </div>
      <div className="text-xs text-muted-foreground space-y-0.5">
        <div className="flex items-center gap-1">
          <Star className="h-3 w-3" /> {rep.paid_invoice_count} 单已结算
          {rep.on_time_rate !== null && ` · ${Math.round(rep.on_time_rate * 100)}% 准时`}
        </div>
        <div>👍 {rep.net_thumbs >= 0 ? "+" : ""}{rep.net_thumbs} 净投票</div>
      </div>
    </div>
  );
}