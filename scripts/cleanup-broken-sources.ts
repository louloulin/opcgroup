// scripts/cleanup-broken-sources.ts
// Disable the truly broken data_sources and remove duplicate (Flight) placeholders.
import "./_env";
import { createClient } from "@supabase/supabase-js";
import { appendFileSync } from "fs";

const LOG = "/tmp/cleanup.log";
function log(line: string) {
  const stamp = new Date().toISOString();
  appendFileSync(LOG, `${stamp} ${line}\n`);
}

type Action = "disable" | "update" | "noop";
type Plan = { name: string; action: Action; reason: string; patch?: Record<string, unknown> };

const plans: Plan[] = [
  { name: "36氪 创投事件 (RSSHub)", action: "disable", reason: "36kr.com/information/ai 302; already covered by 36kr RSS direct feed" },
  { name: "Gitee 推荐 (RSSHub)", action: "disable", reason: "gitee.com/explore 405 (HTML, not RSC); needs html-scrape config" },
  { name: "GitHub OPC releases (atom)", action: "update", reason: "wrong repo path; opc-quan is the real org", patch: { url: "https://github.com/opc-quan/opc-quan/releases.atom" } },
  { name: "GitHub Topics: ai-agent", action: "disable", reason: "github.com/topics HTML; needs html-scrape config" },
  { name: "GitHub Trending (RSSHub)", action: "disable", reason: "github.com/trending HTML; needs html-scrape config" },
  { name: "opcquan 同城 · 北京 venues", action: "disable", reason: "/local/beijing returns 404; covered by master /local source" },
  { name: "opcquan 同城 · 深圳 venues", action: "disable", reason: "/local/shenzhen returns 404; covered by master /local source" },
  { name: "opcquan 广场产品 (Flight)", action: "disable", reason: "missing dataKey/mapping; duplicate of (plaza) which is working" },
  { name: "opcquan 同城场地 (Flight)", action: "disable", reason: "missing dataKey/mapping; duplicate of (local) which is working" },
  { name: "SegmentFault 活动 (RSSHub)", action: "disable", reason: "segmentfault.com/events/feed 410 Gone" },
];

async function main() {
  log("=== cleanup-broken-sources start ===");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: sources } = await admin.from("data_sources").select("id,name,kind,target_type,enabled,config");
  const byName = new Map<string, NonNullable<typeof sources>[number]>();
  for (const s of sources || []) byName.set(s.name, s);
  let disable = 0, update = 0, noop = 0, missing = 0;
  for (const p of plans) {
    const s = byName.get(p.name);
    if (!s) { log(`MISS ${p.name}`); missing++; continue; }
    if (p.action === "disable") {
      const { error } = await admin.from("data_sources").update({
        enabled: false,
        last_error: `disabled: ${p.reason}`,
      }).eq("id", s.id);
      if (error) { log(`ERR  disable ${p.name}: ${error.message}`); }
      else { log(`OFF  ${p.name}  (${p.reason})`); disable++; }
    } else if (p.action === "update" && p.patch) {
      const { error } = await admin.from("data_sources").update({
        ...p.patch,
        last_error: null,
      }).eq("id", s.id);
      if (error) { log(`ERR  update ${p.name}: ${error.message}`); }
      else { log(`UPD  ${p.name} -> ${JSON.stringify(p.patch)}  (${p.reason})`); update++; }
    } else {
      noop++;
    }
  }
  log(`done. disabled=${disable} updated=${update} noop=${noop} missing=${missing}`);
  process.exit(0);
}
main().catch((e) => { log(`FATAL: ${e instanceof Error ? e.stack : e}`); process.exit(1); });
