/**
 * Platform detection for dual Web/Capacitor builds.
 *
 * Web mode: NEXT_PUBLIC_APP_PLATFORM unset or "web"
 *   - SSR with @supabase/ssr cookie-based auth
 *   - API calls use same-origin relative paths
 *
 * App mode: NEXT_PUBLIC_APP_PLATFORM="capacitor"
 *   - Static export (output: "export")
 *   - Token-based auth via createClient() + localStorage
 *   - API calls use NEXT_PUBLIC_API_BASE_URL absolute prefix
 *   - 默认指向 https://opc.lumosai.cc（与 Web Vercel 部署同域名），保证 Android / iOS / 鸿蒙 三端与 Web 共享同一个 API 后端
 */

const PLATFORM = (process.env.NEXT_PUBLIC_APP_PLATFORM || "web") as "web" | "capacitor";

/** True when building/running in Capacitor (static export) mode. */
export function isCapacitor(): boolean {
  return PLATFORM === "capacitor";
}

/** True when running in standard Next.js SSR/SSG mode. */
export function isWeb(): boolean {
  return PLATFORM === "web";
}

/** The current platform identifier. */
export function getPlatform(): "web" | "capacitor" {
  return PLATFORM;
}

/** Default production API base — same Vercel domain as Web deploy (opc.lumosai.cc). */
export const DEFAULT_API_BASE_URL = "https://opc.lumosai.cc";

/**
 * API base URL.
 *   Web mode: returns "" (same-origin).
 *   App mode: returns NEXT_PUBLIC_API_BASE_URL if set, else DEFAULT_API_BASE_URL.
 */
export function getApiBaseUrl(): string {
  if (isWeb()) return "";
  return process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;
}
