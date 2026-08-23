/**
 * Provider-agnostic entry point.
 *
 *   - resolveModel()  → which provider/model to use (DB or env)
 *   - chatComplete()  → real network call (works for all 4 providers)
 *   - normalizeWithLLM(item) → batch normalization for the Orchestrator
 */
import { truncate } from "../limits";
import { resolveModel } from "./resolver";
import { chatCompleteOpenAICompatible } from "./adapters/openai-compatible";
import { chatCompleteAnthropic } from "./adapters/anthropic";
import { normalizeRuleBased, safeDate, type RawItem } from "../normalize";
import type { ChatMessage, ChatOptions, ChatResult } from "./types";

export async function chatComplete(
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<ChatResult | null> {
  const m = await resolveModel();
  if (!m || !m.api_key) return null;
  const common = {
    max_tokens: opts.max_tokens ?? m.max_tokens,
    temperature: opts.temperature ?? m.temperature,
    response_format_json: opts.response_format_json,
    signal: opts.signal,
  };
  try {
    if (m.provider === "anthropic") {
      return await chatCompleteAnthropic(m.base_url, m.model_name, m.api_key, messages, common);
    }
    return await chatCompleteOpenAICompatible(
      m.provider,
      m.base_url,
      m.model_name,
      m.api_key,
      messages,
      common,
    );
  } catch (e) {
    // Mark last_error in DB (best effort, never throw)
    try {
      const admin = (await import("@/lib/supabase/admin")).getAdminClient();
      if (admin && m.id) {
        await admin.from("ai_models").update({ last_error: String(e).slice(0, 500) }).eq("id", m.id);
      }
    } catch {}
    throw e;
  }
}

export async function markModelUsed(id: string | null): Promise<void> {
  if (!id) return;
  try {
    const admin = (await import("@/lib/supabase/admin")).getAdminClient();
    if (admin) await admin.from("ai_models").update({ last_used_at: new Date().toISOString(), last_error: null }).eq("id", id);
  } catch {}
}

const NORMALIZE_SYSTEM = `You are a data normalizer. Given a raw item, output JSON with these exact keys:
- title (string, ≤200 chars)
- summary (string, ≤300 chars)
- excerpt (string, ≤500 chars)
- image (string URL or null)
- author (string or null)
- published_at (ISO 8601 string or null)

Rules:
- NEVER invent facts that are not in the input
- Keep title verbatim unless it's clearly garbage
- Return ONLY valid JSON, no prose, no markdown fences`;

/**
 * Batch normalizer used by the Orchestrator.
 * Falls back to rule-based when no model is configured or the call fails.
 */
export async function normalizeWithLLM(item: RawItem): Promise<RawItem> {
  const m = await resolveModel();
  if (!m || !m.api_key) return normalizeRuleBased(item);
  try {
    const r = await chatComplete(
      [
        { role: "system", content: NORMALIZE_SYSTEM },
        { role: "user", content: `Raw item:\n${JSON.stringify(item).slice(0, 8000)}\n\nReturn JSON now.` },
      ],
      { response_format_json: true, max_tokens: 600, temperature: 0 },
    );
    if (!r) return normalizeRuleBased(item);
    await markModelUsed(m.id);
    const parsed = safeParseJSON(r.content);
    return {
      ...item,
      title: truncate((String(parsed.title || item.title || "")).trim(), 200).text,
      summary: truncate((String(parsed.summary || item.summary || "")).trim(), 2000).text,
      excerpt: truncate((String(parsed.excerpt || item.excerpt || "")).trim(), 500).text,
      image: String(parsed.image || item.image || ""),
      author: String(parsed.author || item.author || ""),
      published_at: safeDate(String(parsed.published_at || item.published_at || "")),
    };
  } catch (e) {
    return normalizeRuleBased(item);
  }
}

function safeParseJSON(s: string): Record<string, unknown> {
  try {
    const cleaned = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const m = s.match(/\{[\s\S]*\}/);
    return m ? (JSON.parse(m[0]) as Record<string, unknown>) : {};
  }
}

export { resolveModel };
export type { ResolvedModel, ChatMessage, ChatOptions, ChatResult, ProviderName } from "./types";
