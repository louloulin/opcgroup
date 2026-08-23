#!/usr/bin/env tsx
/**
 * Run heuristic evals against real DB data.
 *
 *   pnpm eval discovery   — score a sample of recently-persisted items
 *   pnpm eval chat        — score a sample of chat threads (logs only)
 *   pnpm eval all         — both
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change · task 4.3 / 4.4.
 */
import "./_env";
import { getAdminClient } from "../src/lib/supabase/admin";
import { scoreDiscoveryQuality } from "../src/mastra/evals/discovery-quality";
import { scoreChatRelevance } from "../src/mastra/evals/chat-relevance";

type CliTarget = "discovery" | "chat" | "all";

function parseArgs(): { target: CliTarget; sample: number } {
  const args = process.argv.slice(2);
  const target = (args[0] as CliTarget) || "all";
  const sample = Number(args.find((a) => a.startsWith("--sample="))?.slice("--sample=".length)) || 50;
  if (!["discovery", "chat", "all"].includes(target)) {
    console.error(`Unknown target: ${target}. Use discovery | chat | all.`);
    process.exit(1);
  }
  return { target, sample };
}

async function runDiscovery(sample: number): Promise<{ n: number; avg: number; low: number }> {
  const admin = getAdminClient();
  if (!admin) {
    console.error("admin client not configured");
    return { n: 0, avg: 0, low: 0 };
  }
  const { data } = await admin
    .from("extracted_items")
    .select("id, url, title, summary, image, created_at")
    .order("created_at", { ascending: false })
    .limit(sample);
  if (!data || data.length === 0) {
    console.log("discovery: no items in DB");
    return { n: 0, avg: 0, low: 0 };
  }
  let total = 0;
  let low = 0;
  const rows: Array<{ id: string; score: number; reasons: string[] }> = [];
  for (const it of data) {
    const out = scoreDiscoveryQuality({
      url: it.url,
      title: it.title || "",
      summary: it.summary || "",
      image: it.image || undefined,
    });
    total += out.score;
    if (out.score < 0.5) low++;
    rows.push({ id: it.id.slice(0, 8), score: Number(out.score.toFixed(3)), reasons: out.reasons.slice(0, 3) });
  }
  const avg = total / data.length;
  console.log(`\n=== discovery quality (n=${data.length}) ===`);
  console.log(`avg score : ${avg.toFixed(3)}`);
  console.log(`low (<0.5): ${low}  (${((low / data.length) * 100).toFixed(1)}%)`);
  // bottom-5
  rows.sort((a, b) => a.score - b.score);
  console.log("\nworst 5:");
  for (const r of rows.slice(0, 5)) console.log(`  ${r.id}  ${r.score}  ${r.reasons.join(" | ")}`);
  return { n: data.length, avg, low };
}

async function runChat(sample: number): Promise<{ n: number; avg: number; low: number }> {
  const admin = getAdminClient();
  if (!admin) {
    console.log("\n=== chat relevance ===");
    console.log("admin client not configured — skipping");
    return { n: 0, avg: 0, low: 0 };
  }
  // Pull the most recent `user` + `assistant` rows from chat_history, then
  // pair them up by thread_id (chronologically adjacent turns) for scoring.
  const { data, error } = await admin
    .from("chat_history")
    .select("thread_id, role, content, urls, created_at")
    .order("created_at", { ascending: false })
    .limit(sample * 4); // a thread contributes ~2 rows
  if (error) {
    console.log("\n=== chat relevance ===");
    console.log(`query failed: ${error.message}`);
    return { n: 0, avg: 0, low: 0 };
  }
  if (!data || data.length === 0) {
    console.log("\n=== chat relevance ===");
    console.log("chat_history is empty — run /api/chat a few times first.");
    return { n: 0, avg: 0, low: 0 };
  }
  // Walk forward (oldest first) and pair each user → next assistant turn in
  // the same thread. Fall back to "anonymous" thread grouping if no thread_id.
  const sorted = [...data].sort((a, b) =>
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
  const pairs: Array<{ query: string; response: string; urls: string[] }> = [];
  let pendingUser: { query: string; threadId: string } | null = null;
  for (const row of sorted) {
    const threadId = row.thread_id ?? "anonymous";
    if (row.role === "user") {
      pendingUser = { query: row.content, threadId };
    } else if (row.role === "assistant" && pendingUser && pendingUser.threadId === threadId) {
      pairs.push({
        query: pendingUser.query,
        response: row.content,
        urls: (row.urls as string[] | null) ?? [],
      });
      pendingUser = null;
    }
  }
  if (pairs.length === 0) {
    console.log("\n=== chat relevance ===");
    console.log(`chat_history has ${data.length} rows but no user→assistant pairs yet.`);
    return { n: 0, avg: 0, low: 0 };
  }
  let total = 0;
  let low = 0;
  const rows: Array<{ id: string; score: number; reasons: string[] }> = [];
  pairs.forEach((p, i) => {
    const out = scoreChatRelevance(p);
    total += out.score;
    if (out.score < 0.5) low++;
    rows.push({ id: `pair-${i}`, score: Number(out.score.toFixed(3)), reasons: out.reasons.slice(0, 3) });
  });
  const avg = total / pairs.length;
  console.log(`\n=== chat relevance (n=${pairs.length}) ===`);
  console.log(`avg score : ${avg.toFixed(3)}`);
  console.log(`low (<0.5): ${low}  (${((low / pairs.length) * 100).toFixed(1)}%)`);
  rows.sort((a, b) => a.score - b.score);
  console.log("\nworst 3:");
  for (const r of rows.slice(0, 3)) console.log(`  ${r.id}  ${r.score}  ${r.reasons.join(" | ")}`);
  return { n: pairs.length, avg, low };
}

async function main() {
  const { target, sample } = parseArgs();
  console.log(`eval-run target=${target} sample=${sample}`);
  if (target === "discovery" || target === "all") await runDiscovery(sample);
  if (target === "chat" || target === "all") await runChat(sample);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
