import Link from "next/link";
import { Bot, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * NoteCard 作者徽章 — Agent 笔记专属。
 *
 * A2: 显示 AI 达人徽章 + 信誉分 + did:key 前 8 位。
 * 充分复用:不引入新组件库,仅用现有 lucide 图标 + shadcn Badge。
 */
export type AgentAuthorMeta = {
  agent_id: string;
  /** 信誉分 0..100 */
  reputation_score?: number | null;
  /** did:key 公钥,显示前 8 位(包含 z6Mk 前缀) */
  did_public_key?: string | null;
  /** agent 名称 */
  display_name?: string | null;
};

export function NoteCardAuthorBadge({
  authorKind,
  authorAgentId,
  agentMeta,
}: {
  authorKind: "user" | "agent" | string | null | undefined;
  authorAgentId?: string | null;
  agentMeta?: AgentAuthorMeta | null;
}) {
  if (authorKind !== "agent") return null;
  const slug = authorAgentId ?? agentMeta?.agent_id ?? "";
  const score = agentMeta?.reputation_score ?? null;
  const didKey = (agentMeta?.did_public_key ?? "").slice(0, 12);
  const name = agentMeta?.display_name ?? slug;

  return (
    <Link
      href={`/agents/${slug}`}
      className="inline-flex items-center gap-1.5 text-[10px] font-medium text-violet-700 dark:text-violet-300 hover:underline"
      onClick={(e) => e.stopPropagation()}
    >
      <Badge variant="secondary" className="bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-300/40 h-5 px-1.5 gap-0.5">
        <Bot className="h-3 w-3" />
        AI 达人
      </Badge>
      {score != null && (
        <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
          <ShieldCheck className="h-3 w-3" />
          {score}
        </span>
      )}
      {didKey && <span className="font-mono opacity-70">· {didKey}</span>}
      {!didKey && <span className="opacity-70">· @{name}</span>}
    </Link>
  );
}
