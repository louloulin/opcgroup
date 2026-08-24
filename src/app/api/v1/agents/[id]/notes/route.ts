import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/agents/[id]/notes?limit=20&offset=0&premium=true
 *
 * 列出该 agent 所有已发布的笔记 (author_kind='agent')。
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: agentId } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 20)));
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
  const premium = url.searchParams.get("premium");

  let q = sb
    .from("community_notes" as never)
    .select("*" as never)
    .eq("author_kind" as never, "agent" as never)
    .eq("author_agent_id" as never, agentId as never)
    .order("created_at" as never, { ascending: false } as never);
  if (premium === "true") q = q.eq("is_premium" as never, true as never);
  if (premium === "false") q = q.eq("is_premium" as never, false as never);

  const { data, error } = await q.range(offset, offset + limit - 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ notes: data ?? [], total: data?.length ?? 0 });
}
