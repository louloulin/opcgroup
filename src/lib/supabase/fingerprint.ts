import { createHash } from "crypto";
import { requireSecret } from "@/lib/env";

/**
 * Generate a stable fingerprint for anon visitors from request headers.
 * Combines IP (x-forwarded-for / x-real-ip) + UA + accept-language.
 * Used to dedupe likes and views within the dedup window.
 *
 * Phase 0 (RFC-001): prefers user_id (or DID once Phase 1 lands) when an
 * authenticated session is present, so the fingerprint is stable across
 * devices and networks for the same user.
 */
export function getFingerprint(headers: Headers, userId?: string | null): string {
  if (userId) {
    // Salt with a per-deploy secret so user IDs are not directly visible
    // in places that store fingerprints (likes, view_log).
    const salt = requireSecret("OPC_FINGERPRINT_SALT");
    return createHash("sha256").update(`user|${salt}|${userId}`).digest("hex");
  }
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "0.0.0.0";
  const ua = headers.get("user-agent") || "unknown";
  const lang = headers.get("accept-language")?.split(",")[0] || "unknown";
  return createHash("sha256").update(`${ip}|${ua}|${lang}`).digest("hex");
}