import { NextResponse } from "next/server";
import { getAllRadarIssuesSafe } from "@/lib/supabase/data-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getAllRadarIssuesSafe();
  return NextResponse.json(
    { data },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } },
  );
}
