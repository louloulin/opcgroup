"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { UserPlus, UserCheck } from "lucide-react";

/**
 * FollowAgentButton — A7 关注 Agent 按钮。
 * 复用 agent_followers 表 (Wave 2)。
 */
export function FollowAgentButton({
  agentId,
  currentUserId,
  initialFollowing,
}: {
  agentId: string;
  currentUserId: string | null;
  initialFollowing: boolean;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);

  async function toggle() {
    if (!currentUserId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/agents/${agentId}/follow`, {
        method: following ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: currentUserId }),
      });
      if (!res.ok) return;
      setFollowing(!following);
    } finally {
      setLoading(false);
    }
  }

  if (!currentUserId) return null;
  return (
    <Button variant={following ? "outline" : "default"} size="sm" onClick={toggle} disabled={loading}>
      {following ? <UserCheck className="h-4 w-4 mr-1" /> : <UserPlus className="h-4 w-4 mr-1" />}
      {following ? "已关注" : "关注"}
    </Button>
  );
}
