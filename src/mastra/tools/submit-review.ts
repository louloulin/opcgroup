import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";
import { createHash } from "crypto";

/**
 * Mastra Tool: submit_for_review
 *
 * Persists a single extracted item to `extracted_items` + creates a `review_queue` row.
 * Both writes go through the service-role admin client (server-side only).
 *
 * The agent uses this tool whenever the chat user wants to save a finding.
 * After approval in the admin UI it will be promoted to the public table.
 */
export const submitForReviewTool = createTool({
  id: "submit_for_review",
  description:
    "Persist a candidate item (product / news / community / event / tool / venue) into the review queue. The item will appear in /admin/review and only goes public after human approval. Use this whenever the chat user asks to save / capture / remember a finding.",
  inputSchema: z.object({
    target_type: z.enum(["product", "news", "community", "event", "tool", "venue", "radar"]),
    title: z.string().min(1).max(200),
    url: z.string().url().describe("Source URL"),
    summary: z.string().max(300).optional(),
    excerpt: z.string().max(500).optional(),
    image: z.string().url().optional(),
    author: z.string().optional(),
    published_at: z.string().optional(),
    source_name: z.string().default("chat-agent").describe("Human-readable source name"),
  }),
  outputSchema: z.object({
    ok: z.boolean(),
    extracted_item_id: z.string().optional(),
    reason: z.string().optional(),
  }),
  execute: async (context) => {
    const admin = getAdminClient();
    if (!admin) return { ok: false, reason: "service_role_not_configured" };

    const url_hash = createHash("sha256").update(context.url).digest("hex").slice(0, 32);

    // Find or create a data_source row to attribute the submission.
    const sourceName = `${context.target_type}:${context.source_name}`;
    let sourceId: string | null = null;
    const { data: existing } = await admin
      .from("data_sources")
      .select("id")
      .eq("name", sourceName)
      .maybeSingle();
    if (existing) {
      sourceId = existing.id;
    } else {
      const { data: created } = await admin
        .from("data_sources")
        .insert({
          name: sourceName,
          kind: "url-quote",
          target_type: context.target_type,
          config: { url: context.url },
          enabled: false,
        })
        .select("id")
        .single();
      sourceId = created?.id ?? null;
    }

    const { data: ins, error } = await admin
      .from("extracted_items")
      .insert({
        source_id: sourceId ?? "",
        target_type: context.target_type,
        url: context.url,
        url_hash,
        title: context.title,
        summary: context.summary ?? null,
        excerpt: context.excerpt ?? null,
        image: context.image ?? null,
        author: context.author ?? null,
        published_at: context.published_at ?? null,
        status: "pending_review",
      })
      .select("id")
      .single();
    if (error || !ins) return { ok: false, reason: error?.message ?? "insert_failed" };

    await admin.from("review_queue").insert({
      extracted_item_id: ins.id,
      target_type: context.target_type,
      status: "pending",
    });

    return { ok: true, extracted_item_id: ins.id };
  },
});
