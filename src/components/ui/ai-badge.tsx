import { Sparkles } from "lucide-react";
import { Badge } from "./badge";

export function AIBadge({ source }: { source?: string | null }) {
  return (
    <Badge variant="secondary" className="gap-1 text-xs" title={source ? `AI 提取 · 来源：${source}` : "AI 提取"}>
      <Sparkles className="h-3 w-3" />
      AI
    </Badge>
  );
}
