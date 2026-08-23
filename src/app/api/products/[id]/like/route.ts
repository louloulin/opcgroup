import { NextRequest, NextResponse } from "next/server";
import { likeProductAction } from "@/lib/supabase/server-actions";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await likeProductAction({ productId: id });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
