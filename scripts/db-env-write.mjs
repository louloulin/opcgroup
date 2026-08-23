#!/usr/bin/env node
/**
 * Parse `supabase status` output and write the local stack's URL + keys
 * into .env.local, replacing placeholder values.
 *
 * Safe to run repeatedly: only writes if values changed.
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const cwd = process.cwd();
const envPath = resolve(cwd, ".env.local");

let raw;
try {
  raw = execSync("supabase status -o env", { encoding: "utf-8" });
} catch (e) {
  console.error("❌ `supabase status` failed. Is Supabase running?");
  console.error("   Run `pnpm db:start` first.");
  process.exit(1);
}

// supabase status -o env produces lines like: API_URL="http://127.0.0.1:54321"
const env = {};
for (const line of raw.split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)\s*=\s*"?([^"\n]*)"?\s*$/);
  if (m) env[m[1]] = m[2];
}

const map = {
  NEXT_PUBLIC_SUPABASE_URL: env.API_URL ?? "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: env.ANON_KEY ?? "",
  SUPABASE_SERVICE_ROLE_KEY: env.SERVICE_ROLE_KEY ?? "",
  SUPABASE_JWT_SECRET: env.JWT_SECRET ?? "",
};

const missing = Object.entries(map).filter(([, v]) => !v);
if (missing.length) {
  console.error("❌ Could not extract values for:", missing.map(([k]) => k).join(", "));
  process.exit(1);
}

let existing = "";
if (existsSync(envPath)) existing = readFileSync(envPath, "utf-8");
const lines = existing.split("\n");
const written = new Set();
const newLines = lines.map((line) => {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)\s*=/);
  if (m && map[m[1]] !== undefined) {
    written.add(m[1]);
    return `${m[1]}=${map[m[1]]}`;
  }
  return line;
});
for (const k of Object.keys(map)) {
  if (!written.has(k)) newLines.push(`${k}=${map[k]}`);
}

writeFileSync(envPath, newLines.join("\n").replace(/\n+$/, "\n"), { mode: 0o600 });
console.log("✔ .env.local updated:");
for (const [k, v] of Object.entries(map)) {
  console.log(`  ${k.padEnd(28)}= ${v.slice(0, 50)}${v.length > 50 ? "…" : ""}`);
}
