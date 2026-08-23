/**
 * Rule-based extraction (no LLM).
 * Used when LLM_PROVIDER=none (default) or as a fallback.
 */
import { truncate } from "./limits";

export type RawItem = {
  title: string;
  url: string;
  summary?: string;
  excerpt?: string;
  image?: string;
  author?: string;
  published_at?: string;
  raw_text?: string;
  raw_json?: unknown;
};

export function normalizeRuleBased(item: RawItem): RawItem {
  const sum = truncate((item.summary || item.excerpt || "").trim(), 2_000).text;
  const exc = truncate((item.excerpt || item.summary || "").trim(), 500).text;
  return {
    ...item,
    title: (item.title || "").trim().slice(0, 200),
    summary: sum,
    excerpt: exc,
    published_at: safeDate(item.published_at),
  };
}

/**
 * Coerce a candidate date string into a Postgres `timestamptz`-safe value.
 * Returns `undefined` for empty / unparseable inputs so the column falls
 * through to its `NULL` default instead of crashing with
 * `22007 invalid input syntax for type timestamp with time zone`.
 *
 * The same helper is also used by the LLM path in `providers/index.ts` so
 * a model that returns "yesterday" or a malformed ISO string doesn't fail
 * the row insert.
 */
export function safeDate(input: string | null | undefined): string | undefined {
  if (input == null) return undefined;
  const s = String(input).trim();
  if (!s) return undefined;
  // Pre-check: real timestamps contain at least one of { -, /, T, : }.
  // This catches "Example Domain" (stringified HTML text) which has no
  // structural date chars. We deliberately do NOT require a 4-digit year
  // prefix because RFC 2822 ("Fri, 30 May 2025 ...") is the dominant
  // RSS / Atom format and starts with a weekday name.
  if (!/[-/T:]/.test(s)) return undefined;
  const t = Date.parse(s);
  if (Number.isNaN(t)) return undefined;
  return new Date(t).toISOString();
}
