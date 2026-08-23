import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ error: "no admin client" }, { status: 500 });
  try {
    const { sourceId, enabled } = await req.json();
    if (!sourceId || typeof sourceId !== "string" || typeof enabled !== "boolean") {
      return NextResponse.json({ error: "sourceId (string) + enabled (boolean) required" }, { status: 400 });
    }
    const { error } = await admin.from("data_sources").update({ enabled }).eq("id", sourceId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
