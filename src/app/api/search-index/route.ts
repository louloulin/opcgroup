import { NextResponse } from "next/server";
import {
  getCommunitiesSafe,
  getProductsSafe,
  getNewsSafe,
} from "@/lib/supabase/data-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const [communities, products, news] = await Promise.all([
    getCommunitiesSafe(),
    getProductsSafe(),
    getNewsSafe(),
  ]);
  return NextResponse.json(
    { data: { communities, products, news } },
    { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } },
  );
}
