import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { rejectReviewQueueItem } from "@/lib/admin/review-publish";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("editor");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const reason = String(body.reason ?? "").slice(0, 280);

    const result = await rejectReviewQueueItem(id, user.id, reason);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.error === "service_role_missing" ? 503 : 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
