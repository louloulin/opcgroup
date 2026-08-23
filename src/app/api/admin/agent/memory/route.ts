import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ memory: [] });
  const url = new URL(req.url);
  const sourceId = url.searchParams.get("source_id");
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 20), 1), 100);

  try {
    let q = admin.from("agent_memory").select("*").order("learned_at", { ascending: false }).limit(limit);
    if (sourceId) q = q.eq("source_id", sourceId);
    const { data, error } = await q;
    if (error) {
      // Table may not exist yet — return empty gracefully
      if (error.message?.includes("permission denied") || error.message?.includes("does not exist") || error.code === "42P01") {
        return NextResponse.json({ memory: [], note: "agent_memory table not yet created" });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ memory: data ?? [] });
  } catch (err: any) {
    // Handle unexpected errors gracefully
    return NextResponse.json({ memory: [], note: err?.message ?? "unexpected error" });
  }
}
