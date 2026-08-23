// Smoke test: hit the dev server's 7 key routes in parallel and assert HTTP 200.
// Skipped if server unreachable.
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
const ROUTES = [
  "/",
  "/news",
  "/plaza",
  "/admin/login",
  "/admin/runs",
  "/admin/review",
  "/sitemap.xml",
];

test("smoke: 7 key routes return HTTP 200", async (t) => {
  // First check server reachable
  let reachable = true;
  try {
    const r = await fetch(BASE + "/", { signal: AbortSignal.timeout(5000) });
    if (r.status !== 200) reachable = false;
  } catch {
    reachable = false;
  }
  if (!reachable) {
    t.skip(`dev server unreachable at ${BASE}`);
    return;
  }
  // Parallel fetch
  const results = await Promise.all(
    ROUTES.map(async (path) => {
      try {
        const r = await fetch(BASE + path, { signal: AbortSignal.timeout(8000) });
        return { path, status: r.status };
      } catch (e) {
        return { path, status: 0, error: e.message };
      }
    }),
  );
  for (const { path, status } of results) {
    assert.equal(status, 200, `${path} returned ${status}`);
  }
});
