import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireUser, AuthError } from "@/lib/auth/server";
import { rejectReviewQueueItem } from "@/lib/admin/review-publish";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/review/bulk/reject
 * Body: { ids: string[], reason?: string }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser("editor");
    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
    const reason = String(body.reason ?? "批量拒绝").slice(0, 280);

    if (ids.length === 0) {
      return NextResponse.json({ ok: 0, failed: 0, errors: ["no ids provided"] }, { status: 400 });
    }

    let ok = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const id of ids) {
      try {
        const result = await rejectReviewQueueItem(id, user.id, reason);
        if (result.ok) {
          ok++;
        } else {
          failed++;
          errors.push(`${id}: ${result.error ?? "failed"}`);
        }
      } catch (e) {
        failed++;
        errors.push(`${id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    revalidateTag("admin-dashboard", {});
    return NextResponse.json({ ok, failed, errors: errors.slice(0, 20) });
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
