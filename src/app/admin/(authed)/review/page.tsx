import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/card";
import { ListChecks } from "lucide-react";
import { ReviewList, type ReviewItem } from "./review-list-client";
import { EmptyState } from "@/components/admin/empty-state";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

async function loadPage(page: number, unassignedOnly: boolean): Promise<{ items: ReviewItem[]; total: number }> {
  const admin = getAdminClient();
  if (!admin) return { items: [], total: 0 };

  let query = admin
    .from("review_queue")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  if (unassignedOnly) query = query.is("assigned_to", null);

  const { count } = await query;

  let dataQuery = admin
    .from("review_queue")
    .select("id,target_type,status,created_at,extracted_item_id,assigned_to")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (unassignedOnly) dataQuery = dataQuery.is("assigned_to", null);

  const { data: queueRows } = await dataQuery;
  if (!queueRows?.length) return { items: [], total: count ?? 0 };

  const itemIds = [...new Set(queueRows.map((r: any) => r.extracted_item_id))];
  const { data: items } = await admin
    .from("extracted_items")
    .select("id,url,title,summary,excerpt,image,source_id")
    .in("id", itemIds);
  const itemMap = new Map((items ?? []).map((i: any) => [i.id, i]));

  const sourceIds = [...new Set((items ?? []).map((i: any) => i.source_id).filter(Boolean))];
  const { data: sources } = sourceIds.length > 0
    ? await admin.from("data_sources").select("id,name").in("id", sourceIds)
    : { data: [] };
  const sourceMap = new Map((sources ?? []).map((s: any) => [s.id, s]));

  const list = queueRows.map((r: any) => {
    const ei = itemMap.get(r.extracted_item_id);
    const ds = ei?.source_id ? sourceMap.get(ei.source_id) : null;
    return { ...r, extracted_items: ei ? { ...ei, data_sources: ds ? { name: ds.name } : null } : null } as ReviewItem;
  });

  return { items: list, total: count ?? 0 };
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; unassigned?: string }>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const unassignedOnly = sp.unassigned === "1";
  const { items, total } = await loadPage(page, unassignedOnly);
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const filterQs = unassignedOnly ? "&unassigned=1" : "";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><ListChecks className="h-7 w-7"/>审核队列</h1>
          <p className="text-muted-foreground mt-1">
            AI Agent 提取的待审核项 · 批准后自动发布到对应公开页 · 支持批量操作
            {total > 0 && <span className="ml-1">（共 {total} 条）</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={unassignedOnly ? "default" : "outline"}
            size="sm"
            asChild
          >
            <Link href={`/admin/review?page=1${unassignedOnly ? "" : "&unassigned=1"}`}>
              {unassignedOnly ? "✓ 只看未分配" : "只看未分配"}
            </Link>
          </Button>
        </div>
      </div>

      {total === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <EmptyState kind="file" message={unassignedOnly ? "所有待审核项均已分配" : "暂无待审核项"} hint="审核流会在这里出现" />
            <p className="text-sm mt-2">在「数据源」启用一个 RSS feed，然后运行 <code className="bg-muted px-1 rounded">pnpm agent:run</code></p>
          </CardContent>
        </Card>
      ) : (
        <>
          <ReviewList items={items} />

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <Button variant="outline" size="sm" disabled={page <= 1} asChild={page > 1}>
                {page > 1 ? <Link href={`/admin/review?page=${page - 1}${filterQs}`}>上一页</Link> : <span>上一页</span>}
              </Button>
              <span className="text-sm text-muted-foreground px-3">
                第 {page} / {totalPages} 页
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} asChild={page < totalPages}>
                {page < totalPages ? <Link href={`/admin/review?page=${page + 1}${filterQs}`}>下一页</Link> : <span>下一页</span>}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
