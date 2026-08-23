import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireUser, AuthError } from "@/lib/auth/server";
import { approveReviewQueueItem } from "@/lib/admin/review-publish";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/review/bulk/approve
 * Body: { ids: string[] } — review_queue.id values
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser("editor");
    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body.ids) ? body.ids : [];

    if (ids.length === 0) {
      return NextResponse.json({ ok: 0, failed: 0, errors: ["no ids provided"] }, { status: 400 });
    }

    let ok = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const id of ids) {
      try {
        const result = await approveReviewQueueItem(id, user.id, {});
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
