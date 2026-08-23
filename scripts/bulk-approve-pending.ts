import "./_env";
import { getAdminClient } from "../src/lib/supabase/admin";
import { approveReviewQueueItem } from "../src/lib/admin/review-publish";

const TYPE_TO_TABLE: Record<string, string> = {
  news: "news",
  product: "products",
  community: "communities",
  tool: "tools",
  event: "events",
  venue: "venues",
  radar: "radar_issues",
};

async function tableCount(admin: any, table: string): Promise<number> {
  const { count } = await admin.from(table).select("*", { count: "exact", head: true });
  return count ?? -1;
}

async function main() {
  const admin = getAdminClient()!;
  
  // Find super admin user id (729883852@qq.com)
  const { data: users, error: uErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (uErr) throw uErr;
  const admin729 = users.users.find(u => u.email === "729883852@qq.com");
  if (!admin729) throw new Error("super admin not found");
  const actorId = admin729.id;
  console.log("actor:", admin729.email, actorId);
  
  // Snapshot before
  console.log("\n=== BEFORE ===");
  for (const t of Object.values(TYPE_TO_TABLE)) {
    console.log(`  ${t}:`, await tableCount(admin, t));
  }
  
  // Load all pending review_queue items
  const { data: pending, error: pErr } = await admin
    .from("review_queue")
    .select("id, target_type, extracted_item_id")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (pErr) throw pErr;
  if (!pending?.length) { console.log("no pending items"); return; }
  
  console.log(`\n=== ${pending.length} pending items ===`);
  const byType: Record<string, number> = {};
  pending.forEach(p => { byType[p.target_type] = (byType[p.target_type] ?? 0) + 1; });
  console.log("by type:", byType);
  
  // Approve all
  const results = { ok: 0, fail: 0, errors: [] as string[] };
  for (const row of pending) {
    try {
      const r = await approveReviewQueueItem(row.id, actorId, {});
      if (r.ok) {
        results.ok++;
      } else {
        results.fail++;
        results.errors.push(`${row.target_type}/${row.id.slice(0,8)}: ${r.error}`);
      }
    } catch (e: any) {
      results.fail++;
      results.errors.push(`${row.target_type}/${row.id.slice(0,8)}: ${e.message}`);
    }
    if ((results.ok + results.fail) % 20 === 0) {
      process.stdout.write(`  progress ${results.ok + results.fail}/${pending.length}\n`);
    }
  }
  
  console.log(`\n=== DONE ok=${results.ok} fail=${results.fail} ===`);
  if (results.errors.length) {
    console.log("first 20 errors:");
    results.errors.slice(0, 20).forEach(e => console.log("  -", e));
  }
  
  console.log("\n=== AFTER ===");
  for (const t of Object.values(TYPE_TO_TABLE)) {
    console.log(`  ${t}:`, await tableCount(admin, t));
  }
}

main().catch(e => { console.error(e); process.exit(1); });
