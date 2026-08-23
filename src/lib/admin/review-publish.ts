import { randomUUID } from "crypto";
import type { Database, Json } from "@/lib/database.types";
import { getAdminClient } from "@/lib/supabase/admin";

type AdminClient = NonNullable<ReturnType<typeof getAdminClient>>;
type ReviewQueueRow = Database["public"]["Tables"]["review_queue"]["Row"];
type ExtractedItemRow = Database["public"]["Tables"]["extracted_items"]["Row"];

export type PublishResult = { ok: boolean; targetId?: string; error?: string };
export type ReviewOverrides = Record<string, unknown>;

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function optionalText(value: unknown, fallback?: string | null): string | null | undefined {
  if (typeof value === "string") return value;
  return fallback;
}

function int(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string" && value.trim()) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function normalized(item: ExtractedItemRow): Record<string, unknown> {
  const raw = (item.normalized_json ?? item.normalized ?? {}) as Json;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

async function loadQueue(admin: AdminClient, reviewQueueId: string): Promise<ReviewQueueRow | null> {
  const { data, error } = await admin
    .from("review_queue")
    .select("id,extracted_item_id,target_type,status,assigned_to,reason,decided_by,decided_at,created_at,reviewed_at")
    .eq("id", reviewQueueId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ReviewQueueRow | null) ?? null;
}

async function loadItem(admin: AdminClient, extractedItemId: string): Promise<ExtractedItemRow | null> {
  const { data, error } = await admin.from("extracted_items").select("*").eq("id", extractedItemId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ExtractedItemRow | null) ?? null;
}

function sourcePostIdFor(item: ExtractedItemRow): string {
  const n = normalized(item);
  return text(n.source_post_id ?? n.sourcePostId ?? item.url, item.url);
}

async function findExistingTargetId(admin: AdminClient, targetType: string, sourcePostId: string): Promise<string | null> {
  if (!sourcePostId) return null;
  const tables: Record<string, string> = {
    product: "products",
    news: "news",
    community: "communities",
    event: "events",
    tool: "tools",
    venue: "venues",
  };
  const table = tables[targetType];
  if (!table) return null;
  const { data, error } = await admin.from(table as never).select("id").eq("source_post_id", sourcePostId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { id?: string } | null)?.id ?? null;
}

async function insertTarget(admin: AdminClient, targetType: string, item: ExtractedItemRow, overrides: ReviewOverrides): Promise<string> {
  const n = normalized(item);
  const sourcePostId = sourcePostIdFor(item);
  const existingId = await findExistingTargetId(admin, targetType, sourcePostId);
  if (existingId) return existingId;

  const id = text(overrides.id, randomUUID());
  const title = text(overrides.title, item.title);
  const summary = text(overrides.summary, item.summary ?? item.excerpt ?? "");
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  if (targetType === "product") {
    const { error } = await admin.from("products").insert({
      id,
      name: title,
      description: summary,
      image: optionalText(overrides.image, item.image),
      author: text(overrides.author, item.author ?? "AI Agent"),
      category: optionalText(overrides.category, text(n.category)),
      source: text(overrides.source, "agent"),
      ai_extracted: true,
      published_at: now,
      source_post_id: sourcePostId,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  if (targetType === "news") {
    const { error } = await admin.from("news").insert({
      id,
      title,
      summary,
      date: text(overrides.date, today),
      source: text(overrides.source, "AI Agent"),
      category: text(overrides.category, text(n.category, "综合")),
      image: optionalText(overrides.image, item.image),
      ai_extracted: true,
      published_at: now,
      source_post_id: sourcePostId,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  if (targetType === "community") {
    const { error } = await admin.from("communities").insert({
      id,
      name: title,
      city: text(overrides.city, text(n.city, "")),
      province: text(overrides.province, ""),
      description: summary,
      summary,
      tags: stringArray(overrides.tags),
      verified: bool(overrides.verified, false),
      ai_extracted: true,
      published_at: now,
      source: text(overrides.source, "agent"),
      source_post_id: sourcePostId,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  if (targetType === "event") {
    const { error } = await admin.from("events").insert({
      id,
      name: title,
      type: text(overrides.type, "meetup"),
      city: text(overrides.city, text(n.city, "")),
      country: text(overrides.country, "中国"),
      date: text(overrides.date, today),
      description: summary,
      summary,
      organizer: optionalText(overrides.organizer, item.author),
      source: text(overrides.source, "agent"),
      url: text(overrides.url, item.url),
      tags: stringArray(overrides.tags),
      ai_extracted: true,
      published_at: now,
      source_post_id: sourcePostId,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  if (targetType === "tool") {
    const { error } = await admin.from("tools").insert({
      id,
      name: title,
      description: summary,
      category: text(overrides.category, text(n.category, "")),
      pricing: optionalText(overrides.pricing),
      platforms: stringArray(overrides.platforms),
      source: text(overrides.source, "agent"),
      url: text(overrides.url, item.url),
      ai_extracted: true,
      published_at: now,
      source_post_id: sourcePostId,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  if (targetType === "venue") {
    const { error } = await admin.from("venues").insert({
      id,
      name: title,
      city: text(overrides.city, text(n.city, "")),
      country: text(overrides.country, "中国"),
      description: summary,
      summary,
      type: text(overrides.type, "coworking"),
      capacity: int(overrides.capacity, 0),
      price_range: text(overrides.price_range, ""),
      amenities: stringArray(overrides.amenities),
      source: text(overrides.source, "agent"),
      url: text(overrides.url, item.url),
      ai_extracted: true,
      published_at: now,
      source_post_id: sourcePostId,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  if (targetType === "radar") {
    const { error } = await admin.from("radar_issues").insert({
      id,
      issue: int(overrides.issue, 100),
      title,
      date: text(overrides.date, today),
      summary,
      source: text(overrides.source, "agent"),
      ai_extracted: true,
      published_at: now,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  throw new Error(`unsupported target_type: ${targetType}`);
}

async function updateStatuses(admin: AdminClient, queue: ReviewQueueRow, actorId: string, itemStatus: string, queueStatus: string, reason?: string) {
  const now = new Date().toISOString();
  const { error: itemError } = await admin.from("extracted_items").update({ status: itemStatus }).eq("id", queue.extracted_item_id);
  if (itemError) throw new Error(itemError.message);

  const queuePatch: Database["public"]["Tables"]["review_queue"]["Update"] = {
    status: queueStatus,
    decided_by: actorId,
    decided_at: now,
    reviewed_at: now,
  };
  if (reason !== undefined) queuePatch.reason = reason;
  const { error: queueError } = await admin.from("review_queue").update(queuePatch).eq("id", queue.id);
  if (queueError) throw new Error(queueError.message);
}

async function audit(admin: AdminClient, actorId: string, action: string, targetType: string, targetId: string, payload: Record<string, unknown>) {
  const { error } = await admin.from("audit_log").insert({
    actor: actorId,
    action,
    target_table: targetType,
    target_id: targetId,
    payload: payload as Json,
  });
  if (error) throw new Error(error.message);
}

export async function approveReviewQueueItem(reviewQueueId: string, actorId: string, overrides: ReviewOverrides = {}): Promise<PublishResult> {
  const admin = getAdminClient();
  if (!admin) return { ok: false, error: "service_role_missing" };

  const queue = await loadQueue(admin, reviewQueueId);
  if (!queue) return { ok: false, error: "review_queue row not found" };
  const item = await loadItem(admin, queue.extracted_item_id);
  if (!item) return { ok: false, error: "extracted_item not found" };

  const targetId = await insertTarget(admin, queue.target_type, item, overrides);
  await updateStatuses(admin, queue, actorId, "published", "approved");
  await audit(admin, actorId, "approve", queue.target_type, targetId, {
    extracted_item_id: item.id,
    review_queue_id: queue.id,
    overrides,
  });

  return { ok: true, targetId };
}

export async function rejectReviewQueueItem(reviewQueueId: string, actorId: string, reason = ""): Promise<PublishResult> {
  const admin = getAdminClient();
  if (!admin) return { ok: false, error: "service_role_missing" };

  const queue = await loadQueue(admin, reviewQueueId);
  if (!queue) return { ok: false, error: "review_queue row not found" };

  await updateStatuses(admin, queue, actorId, "rejected", "rejected", reason);
  await audit(admin, actorId, "reject", queue.target_type, queue.extracted_item_id, {
    extracted_item_id: queue.extracted_item_id,
    review_queue_id: queue.id,
    reason,
  });

  return { ok: true, targetId: queue.extracted_item_id };
}
