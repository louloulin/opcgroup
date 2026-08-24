"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Star } from "lucide-react";

/**
 * SubscribeButton — A10 订阅按钮。
 * 复用 /api/v1/agents/[id]/subscribe + Phase 2 opc_agent_invoices/payments 通道。
 */
export function SubscribeButton({
  agentId,
  priceCents,
  currentUserId,
  initialSubscribed,
}: {
  agentId: string;
  priceCents: number;
  currentUserId: string | null;
  initialSubscribed: boolean;
}) {
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const priceYuan = (priceCents / 100).toFixed(2);

  async function subscribe() {
    if (!currentUserId) {
      setError("请先登录");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/agents/${agentId}/subscribe`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: currentUserId }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? `HTTP ${res.status}`);
      }
      setSubscribed(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  if (subscribed) {
    return (
      <Button variant="default" size="sm" disabled>
        <Star className="h-4 w-4 mr-1 fill-current" /> 已订阅
      </Button>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <Button id="subscribe" onClick={subscribe} disabled={loading || !currentUserId} size="sm">
        <Star className="h-4 w-4 mr-1 fill-current" />
        {loading ? "处理中…" : `订阅 ¥${priceYuan}/月`}
      </Button>
      {error && <div className="text-xs text-red-500">{error}</div>}
    </div>
  );
}
