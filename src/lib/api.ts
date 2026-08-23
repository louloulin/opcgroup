import { getApiBaseUrl } from "./supabase/platform";

/**
 * Unified API fetch helper — Web 与 App 共用同份代码。
 *
 * Web mode:  apiFetch("/api/communities?count=1") → fetch("/api/communities?count=1")
 *            （同源，dev 用 :3010，prod 走 Vercel 同域）
 * App mode:  apiFetch("/api/communities?count=1") → fetch("https://opc.lumosai.cc/api/communities?count=1")
 *            （绝对域名，与 Web Vercel 部署同后端；通过 NEXT_PUBLIC_API_BASE_URL 注入覆盖）
 *
 * 用法：把所有裸 `fetch("/api/...")` 都换成 `apiFetch("/api/...")`，让 Web 与 App 同份代码运行。
 *
 * 注意：Capacitor WebView 没有 Next.js Route Handler，"fetch('/api/...')" 在 App 模式下必然 404；
 *       必须走绝对域名 opc.lumosai.cc。对于生产尚未部署的 v1/community/* 与 v1/marketplace/*，
 *       推荐方案是改用 createClient().from(table) 直连 Supabase，与 Web 共享同一份数据访问。
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const base = getApiBaseUrl();
  const url = `${base}${path}`;
  return fetch(url, init);
}

/**
 * Convenience: fetch JSON from an API endpoint with automatic error handling.
 * Returns null on failure (callers should handle gracefully).
 */
export async function apiFetchJson<T = unknown>(path: string): Promise<T | null> {
  try {
    const res = await apiFetch(path, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/**
 * Convenience: fetch a count-only endpoint, returning the count or a fallback value.
 */
export async function apiFetchCount(path: string, fallback: number): Promise<number> {
  try {
    const res = await apiFetch(path, { cache: "no-store" });
    if (!res.ok) return fallback;
    const j = await res.json();
    return typeof j.count === "number" ? j.count : fallback;
  } catch {
    return fallback;
  }
}
