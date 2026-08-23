#!/usr/bin/env tsx
/**
 * Verify Supabase/Postgres is reachable AND that .env.local is configured.
 * Exits 0 if all green, 1 otherwise. Useful in CI or pre-flight checks.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const envPath = resolve(process.cwd(), ".env.local");
  const env: Record<string, string> = {};
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf-8").split("\n")) {
      const m = line.match(/^([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
      if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }

  const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_JWT_SECRET"];
  let ok = true;

  console.log("──── Supabase config check ────");
  for (const key of required) {
    const v = env[key];
    if (!v || v === "your_project_url" || v === "your_anon_key" || v.startsWith("eyJ...replace")) {
      console.log(`  ✗ ${key.padEnd(28)}  EMPTY`);
      ok = false;
    } else {
      console.log(`  ✓ ${key.padEnd(28)}  ${v.slice(0, 40)}${v.length > 40 ? "…" : ""}`);
    }
  }

  if (!ok) {
    console.log("\n❌ .env.local is not configured.");
    console.log("   Run `pnpm db:start` (Docker) or fill .env.local with Supabase project credentials.");
    console.log("   The app falls back to static data when these are missing — that's fine for CI but not for live DB work.");
    process.exit(1);
  }

  console.log("\n──── DB reachability ────");
  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

  const tables = ["communities", "products", "news", "radar_issues", "radar_items", "events", "tools", "venues"];
  const counts: Record<string, number | string> = {};
  for (const t of tables) {
    const { count, error } = await client.from(t).select("*", { count: "exact", head: true });
    counts[t] = error ? `ERR ${error.message}` : (count ?? 0);
  }

  let allOk = true;
  for (const t of tables) {
    const v = counts[t];
    const isErr = typeof v === "string";
    console.log(`  ${isErr ? "✗" : "✓"} ${t.padEnd(16)}  ${v}`);
    if (isErr) allOk = false;
  }

  if (!allOk) {
    console.log("\n❌ One or more tables unreachable. Is `pnpm db:start` running?");
    process.exit(1);
  }

  console.log("\n✅ Supabase OK — all 8 tables reachable.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
