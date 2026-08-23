/**
 * auto-format.ts — Auto-format pipeline for extracted_items → target tables.
 *
 * High-confidence items (quality_score >= 0.7) are auto-published to the
 * appropriate target table. Low-confidence items go to review_queue.
 *
 * Invoked after crawl completes, or manually via admin API.
 */

import { getAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/database.types";

type ExtractedItem = Database["public"]["Tables"]["extracted_items"]["Row"];

interface FormatResult {
  itemId: string;
  status: "published" | "queued" | "skipped" | "error";
  targetTable?: string;
  message?: string;
}

/**
 * Auto-format a single extracted_item.
 * Returns the result of the format operation.
 */
export async function autoFormatItem(item: ExtractedItem): Promise<FormatResult> {
  const admin = getAdminClient();
  if (!admin) return { itemId: String(item.id), status: "error", message: "No admin client" };

  const qualityScore = (item as any).quality_score ?? 0.5;
  const targetType = item.target_type;
  const normalized = (item as any).normalized_json || {};

  // Low confidence → review queue
  if (qualityScore < 0.7) {
    await admin.from("review_queue").upsert({
      extracted_item_id: item.id,
      target_type: targetType,
      status: "pending",
    }, { onConflict: "extracted_item_id" });
    return { itemId: String(item.id), status: "queued", message: "quality_score < 0.7" };
  }

  // Check for duplicates in target table
  const isDuplicate = await checkDuplicate(admin, targetType, item);
  if (isDuplicate) {
    return { itemId: String(item.id), status: "skipped", message: "duplicate in target table" };
  }

  try {
    switch (targetType) {
      case "report":
      case "weekly_signal":
        await formatAsNews(admin, item, normalized, targetType);
        return { itemId: String(item.id), status: "published", targetTable: "news" };

      case "ambassador":
        await formatAsAmbassador(admin, item, normalized);
        return { itemId: String(item.id), status: "published", targetTable: "communities" };

      case "demand":
        await formatAsProduct(admin, item, normalized);
        return { itemId: String(item.id), status: "published", targetTable: "products" };

      case "policy":
        await formatAsPolicy(admin, item, normalized);
        return { itemId: String(item.id), status: "published", targetTable: "news" };

      default:
        // For existing types (product, news, community, etc.), the crawl already
        // writes to review_queue. Skip auto-format for these.
        return { itemId: String(item.id), status: "skipped", message: `no auto-format for type: ${targetType}` };
    }
  } catch (e) {
    return { itemId: String(item.id), status: "error", message: (e as Error).message };
  }
}

/**
 * Batch auto-format all pending high-confidence items.
 */
export async function autoFormatAll(): Promise<{ results: FormatResult[]; summary: Record<string, number> }> {
  const admin = getAdminClient();
  if (!admin) return { results: [], summary: { error: 1 } };

  // Get all pending items with quality_score >= 0.7, limit to 50 per batch
  const { data: items } = await admin
    .from("extracted_items")
    .select("*")
    .eq("status", "pending_review")
    .order("created_at", { ascending: false })
    .limit(50);

  if (!items || items.length === 0) {
    return { results: [], summary: { empty: 1 } };
  }

  const results: FormatResult[] = [];
  const summary: Record<string, number> = {};

  for (const item of items as unknown as ExtractedItem[]) {
    const result = await autoFormatItem(item);
    results.push(result);
    summary[result.status] = (summary[result.status] || 0) + 1;

    // Update extracted_items status
    if (result.status === "published") {
      await admin.from("extracted_items").update({ status: "published" }).eq("id", item.id);
    }
  }

  return { results, summary };
}

// --- Internal helpers ---

async function checkDuplicate(
  admin: ReturnType<typeof getAdminClient>,
  targetType: string,
  item: ExtractedItem
): Promise<boolean> {
  if (!admin) return false;
  const title = (item.title || "").trim();
  if (!title) return false;

  let table: string;
  switch (targetType) {
    case "report":
    case "weekly_signal":
    case "policy":
      table = "news";
      break;
    case "ambassador":
      table = "communities";
      break;
    case "demand":
      table = "products";
      break;
    default:
      return false;
  }

  const { count } = await admin
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("title" as any, title);

  return (count ?? 0) > 0;
}

async function formatAsNews(
  admin: ReturnType<typeof getAdminClient>,
  item: ExtractedItem,
  normalized: Record<string, unknown>,
  targetType: string
): Promise<void> {
  const newsItem: Record<string, unknown> = {
    title: (item.title || "").slice(0, 200),
    summary: (item.summary || "").slice(0, 2000),
    date: (item.published_at || new Date().toISOString()).slice(0, 10),
    source: targetType === "weekly_signal" ? "Weekly Signal" : (item.author || "OPC圈编辑部"),
    category: normalized.category || (targetType === "report" ? "报告" : "周刊"),
    image: item.image || null,
    ai_extracted: true,
    created_at: new Date().toISOString(),
  };

  await admin.from("news").upsert(newsItem, { onConflict: "title" });
}

async function formatAsAmbassador(
  admin: ReturnType<typeof getAdminClient>,
  item: ExtractedItem,
  normalized: Record<string, unknown>
): Promise<void> {
  const city = (normalized.city || item.city || "未知城市") as string;
  const name = (item.author || item.title || "主理人") as string;
  const id = `ambassador-${city}-${name}`.replace(/\s+/g, "-").toLowerCase().slice(0, 64);

  const community: Record<string, unknown> = {
    id,
    name: `${name}（${city}主理人）`,
    city,
    description: (item.summary || item.excerpt || "").slice(0, 2000),
    tags: (normalized.tags as string[]) || [],
    image: item.image || null,
    province: city,
    created_at: new Date().toISOString(),
  };

  await admin.from("communities").upsert(community, { onConflict: "id" });
}

async function formatAsProduct(
  admin: ReturnType<typeof getAdminClient>,
  item: ExtractedItem,
  normalized: Record<string, unknown>
): Promise<void> {
  const product: Record<string, unknown> = {
    name: (item.title || "").slice(0, 100),
    description: (item.summary || item.excerpt || "").slice(0, 2000),
    author: (item.author || "创业者") as string,
    category: (normalized.category as string) || "DEMAND",
    image: item.image || null,
    ai_extracted: true,
    created_at: new Date().toISOString(),
  };

  await admin.from("products").upsert(product, { onConflict: "name" });
}

async function formatAsPolicy(
  admin: ReturnType<typeof getAdminClient>,
  item: ExtractedItem,
  normalized: Record<string, unknown>
): Promise<void> {
  const newsItem: Record<string, unknown> = {
    title: (item.title || "").slice(0, 200),
    summary: (item.summary || "").slice(0, 2000),
    date: (item.published_at || new Date().toISOString()).slice(0, 10),
    source: normalized.region || item.author || "政策库",
    category: "政策",
    image: item.image || null,
    ai_extracted: true,
    created_at: new Date().toISOString(),
  };

  await admin.from("news").upsert(newsItem, { onConflict: "title" });
}
