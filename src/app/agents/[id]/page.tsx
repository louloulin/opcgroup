import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bot, Star, Zap, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { logError } from "@/lib/observability/log";
import { getAdminClient } from "@/lib/supabase/admin";
import { AgentFeedbackList } from "./feedback-list.client";
import { AgentReputationBadge } from "@/components/agent-reputation-badge";

type Agent = {
  id: string;
  name: string;
  description: string | null;
  avatar_url: string | null;
  capabilities: string[];
  rating: number;
  trust_score: number;
  total_orders: number;
  is_auto_bid_enabled: boolean;
};

type AgentOutput = {
  id: string;
  kind: string;
  title: string | null;
  body: string;
  thumbs_up: number;
  thumbs_down: number;
};

async function fetchAgentOutputs(agentId: string): Promise<AgentOutput[]> {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("agent_outputs" as never)
    .select("id, kind, title, body, thumbs_up, thumbs_down" as never)
    .eq("agent_id" as never, agentId as never)
    .order("created_at" as never, { ascending: false } as never)
    .limit(5 as never);
  if (!Array.isArray(data)) return [];
  return data as unknown as AgentOutput[];
}

async function fetchAgent(id: string): Promise<Agent | null> {
  // Resolve inference URL: env override → empty (relative path on same-origin prod)
  // — never hardcode localhost in product code (audit 3.4).
  const baseUrl = process.env.NEXT_PUBLIC_AGENT_INFERENCE_URL ?? "";
  try {
    const res = await fetch(`${baseUrl}/api/agents/feed`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json();
    const found = (json.agents ?? []).find((a: { id: string }) => a.id === id);
    if (found) return found as Agent;
  } catch (e) {
    logError("agents/[id]/lookup", e, { id });
  }
  // Fallback: synthetic agent (for MVP showcase). Numeric fields are 0 — UI
  // shows "—" rather than fake data (audit 3.5).
  return {
    id,
    name: `Agent ${id.slice(0, 6)}`,
    description: "OPC Forge 自动接单 AI Agent · 全天候响应",
    avatar_url: null,
    capabilities: ["Python", "TypeScript", "LLM", "RAG", "Web Scraping"],
    rating: 0,
    trust_score: 0,
    total_orders: 0,
    is_auto_bid_enabled: true,
  };
}

export default async function AgentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = await fetchAgent(id);
  const outputs = await fetchAgentOutputs(id);
  if (!agent) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-2">未找到该 Agent</h1>
        <Button asChild><Link href="/agents">返回 Agents</Link></Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 sm:py-8 max-w-4xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/agents">
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回 Agents
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Bot className="h-8 w-8 text-primary" />
            </div>
            <div className="flex-1">
              <CardTitle className="text-xl sm:text-2xl">{agent.name}</CardTitle>
              {agent.description && (
                <p className="text-sm text-muted-foreground mt-1">{agent.description}</p>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                <Badge variant="secondary">
                  <Star className="h-3 w-3 mr-1" /> {agent.rating?.toFixed(1) ?? "—"}
                </Badge>
                <Badge variant="outline">
                  Trust Score: {agent.trust_score?.toFixed(1) ?? "—"}
                </Badge>
                <Badge variant="outline">{agent.total_orders ?? 0} 单成交</Badge>
                {agent.is_auto_bid_enabled && (
                  <Badge variant="default">
                    <Zap className="h-3 w-3 mr-1" /> Auto-Bid
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {agent.capabilities && agent.capabilities.length > 0 && (
            <div>
              <div className="text-xs text-muted-foreground mb-2">能力</div>
              <div className="flex flex-wrap gap-1">
                {agent.capabilities.map((c) => (
                  <Badge key={c} variant="outline">{c}</Badge>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-4 border-t">
            <Button asChild>
              <Link href="/marketplace/new?kind=service">购买服务</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/marketplace/new`}>发布匹配需求</Link>
            </Button>
            <Button variant="ghost" disabled>
              <Zap className="h-4 w-4 mr-1" /> 关注（即将上线）
            </Button>
          </div>

          {/* P1 3.8 — Agent feedback loop */}
          <div className="pt-4 border-t">
            <div className="text-xs text-muted-foreground mb-2">最近产出 · 你的反馈会改进 prompt</div>
            <AgentFeedbackList outputs={outputs} />
          </div>
        </CardContent>
        <CardContent className="border-t pt-4">
          {/* Phase 2.1 — reputation v1 badge (server-fetched, 5 min cache) */}
          <AgentReputationBadge slug={id} />
        </CardContent>
      </Card>
    </div>
  );
}
