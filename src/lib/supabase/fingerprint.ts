import { createHash } from "crypto";

/**
 * Generate a stable fingerprint for anon visitors from request headers.
 * Combines IP (x-forwarded-for / x-real-ip) + UA + accept-language.
 * Used to dedupe likes and views within the dedup window.
 */
export function getFingerprint(headers: Headers): string {
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "0.0.0.0";
  const ua = headers.get("user-agent") || "unknown";
  const lang = headers.get("accept-language")?.split(",")[0] || "unknown";
  return createHash("sha256").update(`${ip}|${ua}|${lang}`).digest("hex");
}
