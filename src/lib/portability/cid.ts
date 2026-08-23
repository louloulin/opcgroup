import { createHash } from "crypto";

/**
 * Client-side CIDv1 computation that matches the SQL function
 * opc_compute_content_cid() in supabase/migrations/20260823000002_cid_trigger.sql.
 *
 * Phase 0 uses multibase 'f' (hex) encoding for portability without pgcrypto
 * dependency on the JS side. Phase 3 (IPFS) will normalize to multibase 'b' (base32).
 */
const CID_PREFIX = Buffer.from([0x01, 0x55, 0x12, 0x20]); // v1, raw codec, SHA-256, 32-byte digest

export function normalizeText(input: string | null | undefined): string {
  if (!input) return "";
  return input.toLowerCase().replace(/\s+/g, " ").trim();
}

export function computeContentCid(fields: Array<string | null | undefined>): string | null {
  const parts = fields.map(normalizeText);
  const joined = parts.join("\x1f");
  // If only the 3 separators (≤3 chars), there is no real content.
  if (joined.length <= 3) return null;
  const digest = createHash("sha256").update(joined).digest();
  const full = Buffer.concat([CID_PREFIX, digest]);
  return "f" + full.toString("hex");
}