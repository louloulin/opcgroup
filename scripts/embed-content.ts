/**
 * scripts/embed-content.ts — bulk-embed existing extracted_items into opc_content_embeddings.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Usage:
 *   pnpm tsx scripts/embed-content.ts            # idempotent
 *   pnpm tsx scripts/embed-content.ts --dry-run
 */
import { getAdminClient } from "../src/lib/supabase/admin";
import { resolveModel } from "../src/lib/agent/providers/resolver";

const DRY_RUN = process.argv.includes("--dry-run");

async function embed(text: string, model: { provider: string; model_name: string; api_key: string; base_url: string | null }): Promise<number[] | null> {
  // Use the OpenAI-compatible embeddings endpoint when provider is openai; otherwise skip.
  if (model.provider !== "openai" || !model.api_key) return null;
  const baseUrl = model.base_url || "https://api.openai.com/v1";
  const r = await fetch(`${baseUrl.replace(/\/$/, "")}/embeddings`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${model.api_key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ input: text.slice(0, 8000), model: "text-embedding-3-small" }),
  });
  if (!r.ok) {
    console.warn(`embeddings: ${r.status}`);
    return null;
  }
  const j = await r.json() as { data?: Array<{ embedding: number[] }> };
  return j.data?.[0]?.embedding ?? null;
}

async function main() {
  const admin = getAdminClient();
  if (!admin) { console.error("service_role_missing"); process.exit(1); }
  const model = await resolveModel();
  if (!model) { console.error("no_active_model"); process.exit(1); }

  const { data: items, error } = await admin
    .from("extracted_items")
    .select("id,title,summary,url,normalized_json")
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) { console.error(error.message); process.exit(1); }
  if (!items || items.length === 0) { console.log("no items"); return; }

  const { data: existing } = await admin.from("opc_content_embeddings").select("item_id");
  const seen = new Set((existing ?? []).map((e) => (e as { item_id: string }).item_id));

  let processed = 0, skipped = 0, embedded = 0;
  for (const item of items) {
    if (seen.has(item.id)) { skipped++; continue; }
    const text = `${item.title ?? ""}\n\n${item.summary ?? ""}`.trim();
    if (!text) { skipped++; continue; }
    if (DRY_RUN) { processed++; continue; }

    const vec = await embed(text, model);
    if (!vec) { skipped++; continue; }

    const { error: insErr } = await admin.from("opc_content_embeddings").insert({
      item_id: item.id,
      text,
      embedding: vec as unknown as never,
      source_url: item.url,
      metadata: { title: item.title },
    });
    if (insErr) {
      console.warn(`insert failed for ${item.id}: ${insErr.message}`);
      skipped++;
      continue;
    }
    embedded++;
    processed++;
    if (processed % 50 === 0) console.log(`processed=${processed} embedded=${embedded} skipped=${skipped}`);
  }

  console.log(`done processed=${processed} embedded=${embedded} skipped=${skipped} dry_run=${DRY_RUN}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
