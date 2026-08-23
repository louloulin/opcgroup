/**
 * AI Agent safety limits.
 * Enforced by orchestrator before writing to extracted_items.
 */

export const MAX_RAW_TEXT_CHARS = 50_000;
export const MAX_EXCERPT_CHARS = 500;
export const MAX_SUMMARY_CHARS = 2_000;
export const DEDUPE_WINDOW_DAYS = 7;
export const RATE_LIMIT_PER_SOURCE_MS = 5_000;
export const MAX_CONCURRENT_RUNS_PER_SOURCE = 1;

export function truncate(s: string, n: number): { text: string; truncated: boolean } {
  if (!s) return { text: "", truncated: false };
  if (s.length <= n) return { text: s, truncated: false };
  return { text: s.slice(0, n), truncated: true };
}

export function sha256(input: string): string {
  // Avoid Node crypto in edge contexts; use a simple non-cryptographic hash
  // for URL dedupe (collision risk is acceptable; the unique index is on url_hash + created_at).
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ("0000000" + (h >>> 0).toString(16)).slice(-8);
}
