#!/usr/bin/env node
// audit-admin-states.mjs — scan src/app/admin/**/page.tsx, report missing state files
//
// Flags:
//   ✗loading   page.tsx 同级无 loading.tsx
//   ✗error     page.tsx 同级无 error.tsx
//   ✗empty     page.tsx 内有硬编码中文空态文案（应改用 <EmptyState>）
//
// Exit code: 1 if any page has missing flags, 0 otherwise
//
// Usage: node scripts/audit-admin-states.mjs
//        node scripts/audit-admin-states.mjs --quiet   # 只输出汇总

import { readdir, readFile, stat } from "node:fs/promises";
import { join, sep } from "node:path";

const ROOT = "src/app/admin";
const HARDCODED_EMPTY = /(暂无|没有数据|暂无数据|No data|空数据|还没有)/;

const quiet = process.argv.includes("--quiet");

async function findPages(dir) {
  const out = [];
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return out; }
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      // Next.js route groups: 跳过目录名包裹的 (...)
      out.push(...(await findPages(full)));
    } else if (e.name === "page.tsx") {
      out.push(dir);
    }
  }
  return out;
}

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

const pages = await findPages(ROOT);
let issues = 0;
const rows = [];

for (const p of pages) {
  const loading = await exists(join(p, "loading.tsx"));
  const error = await exists(join(p, "error.tsx"));
  let emptyHardcoded = false;
  try {
    const src = await readFile(join(p, "page.tsx"), "utf8");
    // Skip EmptyState message/hint props - 它们就是文案本身
    const stripped = src.replace(/\b(message|hint)="[^"]*"/g, "");
    emptyHardcoded = HARDCODED_EMPTY.test(stripped);
  } catch {}

  const parts = p.split(sep); const idx = parts.indexOf("admin"); const rel = "/" + parts.slice(idx).filter(s => !s.startsWith("(")).join("/");
  const flags = [
    loading ? "✓load" : "✗load",
    error ? "✓err " : "✗err ",
    emptyHardcoded ? "✗empty" : "✓empty",
  ];
  if (!loading || !error || emptyHardcoded) issues++;
  rows.push({ rel, flags });
}

if (!quiet) {
  console.log("\n  Page".padEnd(40) + " load  err   empty");
  console.log("  " + "-".repeat(60));
  for (const r of rows) {
    console.log("  " + r.rel.padEnd(40) + " " + r.flags.join("  "));
  }
}
console.log(`\n${pages.length} pages, ${issues} with issues`);
process.exit(issues > 0 ? 1 : 0);
