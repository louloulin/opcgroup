import { NextRequest, NextResponse } from "next/server";
import { getCommunitiesSafe } from "@/lib/supabase/data-service";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // Cheap count-only endpoint for homepage stats. Falls back to length of safe list.
  if (req.nextUrl.searchParams.get("count") === "1") {
    try {
      const admin = getAdminClient();
      if (admin) {
        const { count, error } = await admin
          .from("communities")
          .select("*", { count: "exact", head: true });
        if (!error && typeof count === "number") {
          return NextResponse.json(
            { count },
            { headers: { "Cache-Control": "s-maxage=120, stale-while-revalidate=600" } },
          );
        }
      }
    } catch {
      // fall through to list-based count
    }
    const data = await getCommunitiesSafe();
    return NextResponse.json(
      { count: data.length },
      { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } },
    );
  }

  const data = await getCommunitiesSafe();
  return NextResponse.json(
    { data },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } },
  );
}
