import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { approveReviewQueueItem } from "@/lib/admin/review-publish";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("editor");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const overrides = body.overrides ?? {};

    const result = await approveReviewQueueItem(id, user.id, overrides);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.error === "service_role_missing" ? 503 : 400 });
    }

    return NextResponse.json({ ok: true, result: result.targetId });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
