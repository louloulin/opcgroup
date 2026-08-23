/**
 * In-memory token-bucket rate limiter (P1 audit 3.1).
 *
 * Strategy: per (key, route) bucket with constant refill rate. Rejects with
 * 429 + Retry-After when bucket is empty. In-memory only — survives within a
 * single Node process; on serverless cold starts the bucket resets, which is
 * acceptable for our threat model (block single-actor loops, not coordinated
 * DDoS). Swap to Upstash/Redis when production traffic warrants it.
 */

type Bucket = {
  tokens: number;
  lastRefill: number;
};

type RouteConfig = {
  capacity: number;
  refillPerSec: number;
};

const ROUTE_LIMITS: Record<string, RouteConfig> = {
  // Auth: tighter (credential-stuffing risk)
  auth: { capacity: 10, refillPerSec: 10 / 60 }, // 10 / minute
  // Agent triggers: protect LLM budget
  agent: { capacity: 20, refillPerSec: 20 / 60 }, // 20 / minute
  // Export / import: bandwidth + DB cost
  portability: { capacity: 5, refillPerSec: 5 / 300 }, // 5 / 5 min
  // Default for everything else (still bounded)
  default: { capacity: 60, refillPerSec: 1 }, // 60 burst, +1/s steady
};

const buckets = new Map<string, Bucket>();

function getLimitForRoute(route: string): RouteConfig {
  for (const [prefix, cfg] of Object.entries(ROUTE_LIMITS)) {
    if (route.startsWith(prefix)) return cfg;
  }
  return ROUTE_LIMITS.default;
}

function classifyRoute(pathname: string): string {
  if (pathname.startsWith("/api/auth/")) return "auth";
  if (pathname.startsWith("/api/v1/agents/") || pathname.startsWith("/api/agents/")) return "agent";
  if (pathname.startsWith("/api/v1/me/")) return "portability";
  return "default";
}

function refill(bucket: Bucket, cfg: RouteConfig, now: number): void {
  const elapsed = (now - bucket.lastRefill) / 1000;
  if (elapsed <= 0) return;
  bucket.tokens = Math.min(cfg.capacity, bucket.tokens + elapsed * cfg.refillPerSec);
  bucket.lastRefill = now;
}

/**
 * Consume one token for (route, ip). Returns ok + retryAfterSec when ok=false.
 * `ip` should come from `getRateLimitKey(req)` which prefers x-forwarded-for.
 */
export function checkRateLimit(
  route: string,
  ip: string,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const cfg = getLimitForRoute(route);
  const key = `${route}|${ip}`;
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { tokens: cfg.capacity, lastRefill: now };
    buckets.set(key, bucket);
  }
  refill(bucket, cfg, now);
  if (bucket.tokens < 1) {
    const needed = 1 - bucket.tokens;
    const retryAfterSec = Math.max(1, Math.ceil(needed / cfg.refillPerSec));
    return { ok: false, retryAfterSec };
  }
  bucket.tokens -= 1;
  return { ok: true };
}

/** Extract a stable client IP from common proxy headers, fall back to "unknown". */
export function getRateLimitKey(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real;
  return "unknown";
}

/**
 * Convenience wrapper: returns a 429 NextResponse if the route is over-limit,
 * else null. Route is auto-classified from the request URL.
 */
export function rateLimitResponse(req: Request): Response | null {
  const url = new URL(req.url);
  const route = classifyRoute(url.pathname);
  const ip = getRateLimitKey(req);
  const verdict = checkRateLimit(route, ip);
  if (verdict.ok) return null;
  return new Response(
    JSON.stringify({
      error: "rate_limited",
      retry_after_sec: verdict.retryAfterSec,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(verdict.retryAfterSec),
      },
    },
  );
}