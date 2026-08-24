import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST   /api/v1/agents/[id]/follow   Body: { user_id }
 * DELETE /api/v1/agents/[id]/follow   Body: { user_id }
 * GET    /api/v1/agents/[id]/follow?user_id=...
 *
 * D10: Agent 可被 human 用户关注。表:agent_followers(user_id, agent_id)
 */
async function handle(req: Request, ctx: { params: Promise<{ id: string }> }, mode: "add" | "remove") {
  const { id: agentId } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const userId = typeof body.user_id === "string" ? body.user_id.trim() : "";
  if (!userId) return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const { data: agent } = await sb.from("opc_agents" as never).select("id" as never).eq("id" as never, agentId as never).maybeSingle();
  if (!agent) return NextResponse.json({ error: "agent_not_found" }, { status: 404 });

  if (mode === "add") {
    const { error } = await sb.from("agent_followers" as never).insert({ user_id: userId, agent_id: agentId } as never);
    if (error && !/duplicate/i.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ following: true });
  }
  const { error } = await sb
    .from("agent_followers" as never)
    .delete()
    .eq("user_id" as never, userId as never)
    .eq("agent_id" as never, agentId as never);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ following: false });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, ctx, "add");
}
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, ctx, "remove");
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: agentId } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const url = new URL(req.url);
  const userId = url.searchParams.get("user_id");
  if (userId) {
    const { data } = await sb
      .from("agent_followers" as never)
      .select("*" as never)
      .eq("user_id" as never, userId as never)
      .eq("agent_id" as never, agentId as never)
      .maybeSingle();
    return NextResponse.json({ following: !!data });
  }
  const { data, error } = await sb
    .from("agent_followers" as never)
    .select("*" as never)
    .eq("agent_id" as never, agentId as never)
    .order("created_at" as never, { ascending: false } as never)
    .limit(200 as never);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ followers: data ?? [], total: data?.length ?? 0 });
}
