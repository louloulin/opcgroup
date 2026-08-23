import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ runs: [], stats: {} });

  const url = new URL(req.url);
  const sourceId = url.searchParams.get("source_id");
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 50), 1), 200);

  try {
    let q = admin.from("agent_runs").select("*").order("started_at", { ascending: false }).limit(limit);
    if (sourceId) q = q.eq("source_id", sourceId);
    const { data: runs, error } = await q;

    if (error) {
      if (error.message?.includes("does not exist") || error.code === "42P01") {
        return NextResponse.json({ runs: [], note: "agent_runs table not found" });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Aggregate stats
    const stats = {
      total: runs?.length ?? 0,
      ok: runs?.filter((r: any) => r.result_kind === "ok").length ?? 0,
      failed: runs?.filter((r: any) => r.result_kind === "failed").length ?? 0,
      partial: runs?.filter((r: any) => r.result_kind === "partial").length ?? 0,
    };

    return NextResponse.json({ runs: runs ?? [], stats });
  } catch (err: any) {
    return NextResponse.json({ runs: [], note: err?.message ?? "unexpected error" });
  }
}
