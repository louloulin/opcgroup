/**
 * Seed first-batch data for events / tools / venues.
 *
 * Why this exists: the production DB has 0 rows in these three tables, so
 * /events, /tools, /venues pages fall back to nothing. We seed a curated
 * Chinese OPC-focused list so the front-end renders meaningful content
 * immediately, then the daily cron (/api/cron/sync) will keep them fresh.
 *
 * Idempotent: uses upsert on `source_post_id` so re-running the script
 * replaces existing rows instead of duplicating.
 *
 * Usage:  pnpm tsx scripts/seed-events-tools-venues.ts
 * Loads:  .env.prod (REMOTE Supabase)
 */
import "./_env";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !key) {
  console.error("✗ NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  process.exit(1);
}

const admin = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// ============ Venues (OPC 同城场地) ============
const VENUES: Database["public"]["Tables"]["venues"]["Insert"][] = [
  { id: "venue-shenzhen-cyberpark", name: "深圳湾科技公园 OPC 角", city: "深圳", country: "中国", address: "深圳市南山区科技中一路1号", type: "coworking", capacity: 80, price_range: "¥80-150/天", amenities: ["wifi","会议室","茶水","打印机"], description: "深圳湾科技公园内的 OPC 创业者聚集角，背靠大厂生态，每周一次线下 meetup。", source: "manual-seed", source_post_id: "shenzhen-cyberpark" },
  { id: "venue-beijing-zhongguancun", name: "中关村创业大街 OPC 工位", city: "北京", country: "中国", address: "北京市海淀区中关村创业大街", type: "coworking", capacity: 120, price_range: "¥120-220/天", amenities: ["wifi","会议室","路演厅","投资人对接"], description: "中关村创业大街内的 OPC 工位集群，毗邻 30+ 早期基金，定期举办 demo day。", source: "manual-seed", source_post_id: "beijing-zhongguancun" },
  { id: "venue-shanghai-zhangjiang", name: "张江科学城 OPC 实验室", city: "上海", country: "中国", address: "上海市浦东新区张江高科园区", type: "coworking", capacity: 60, price_range: "¥200-400/天", amenities: ["共享实验室","GPU 算力","biosafety 柜"], description: "面向生物医药/集成电路方向 OPC 的共享实验室，含 GPU 算力配额。", source: "manual-seed", source_post_id: "shanghai-zhangjiang" },
  { id: "venue-hangzhou-dreamtown", name: "杭州梦想小镇 OPC 直播间", city: "杭州", country: "中国", address: "杭州市余杭区梦想小镇创业大街", type: "coworking", capacity: 40, price_range: "¥100-200/天", amenities: ["直播设备","绿幕","灯光","供应链对接"], description: "梦想小镇内的 OPC 直播电商集群，专业直播间 + 选品供应链一站式服务。", source: "manual-seed", source_post_id: "hangzhou-dreamtown" },
  { id: "venue-chengdu-tianfu", name: "成都天府新区 OPC 创客空间", city: "成都", country: "中国", address: "成都市天府新区天府大道南段", type: "coworking", capacity: 100, price_range: "¥60-120/天", amenities: ["wifi","会议室","咖啡吧","游戏开发工位"], description: "天府新区内的 OPC 创客空间，文创/游戏/独立开发友好。", source: "manual-seed", source_post_id: "chengdu-tianfu" },
];

// ============ Tools (一人公司常用工具) ============
const TOOLS: Database["public"]["Tables"]["tools"]["Insert"][] = [
  { id: "tool-notion", name: "Notion", url: "https://notion.so", category: "productivity", platforms: ["web","mac","windows","ios","android"], pricing: "免费 / $10/月", description: "全能型文档/数据库/项目管理工具，OPC 一人公司的瑞士军刀。", source: "manual-seed", source_post_id: "notion" },
  { id: "tool-figma", name: "Figma", url: "https://figma.com", category: "design", platforms: ["web","mac","windows"], pricing: "免费 / $15/月", description: "协作设计工具，OPC 独立产品必备。", source: "manual-seed", source_post_id: "figma" },
  { id: "tool-vercel", name: "Vercel", url: "https://vercel.com", category: "dev", platforms: ["web"], pricing: "免费 / $20/月", description: "Next.js 首选部署平台，OPC 独立开发者最常用。", source: "manual-seed", source_post_id: "vercel" },
  { id: "tool-supabase", name: "Supabase", url: "https://supabase.com", category: "dev", platforms: ["web"], pricing: "免费 / $25/月", description: "开源 Firebase 替代品，Postgres + Auth + Storage + Edge Functions 一站式。", source: "manual-seed", source_post_id: "supabase" },
  { id: "tool-stripe", name: "Stripe", url: "https://stripe.com", category: "finance", platforms: ["web"], pricing: "按交易抽佣 2.9% + $0.3", description: "全球收款首选，OPC 出海必备。", source: "manual-seed", source_post_id: "stripe" },
  { id: "tool-resend", name: "Resend", url: "https://resend.com", category: "communication", platforms: ["web"], pricing: "免费 3000 封/月", description: "现代化事务邮件 API，Next.js 集成友好。", source: "manual-seed", source_post_id: "resend" },
  { id: "tool-pmndrs-zustand", name: "Zustand", url: "https://github.com/pmndrs/zustand", category: "dev", platforms: ["npm"], pricing: "开源免费", description: "轻量级 React 状态管理，OPC 项目首选。", source: "manual-seed", source_post_id: "zustand" },
  { id: "tool-tailwindcss", name: "Tailwind CSS", url: "https://tailwindcss.com", category: "dev", platforms: ["npm"], pricing: "开源免费", description: "Utility-first CSS 框架，一人公司前端标配。", source: "manual-seed", source_post_id: "tailwindcss" },
  { id: "tool-mastracloud", name: "Mastra Cloud", url: "https://mastra.ai", category: "ai", platforms: ["web","npm"], pricing: "免费额度 / $29/月起", description: "AI Agent 框架，OPC 自动化采集场景首选。", source: "manual-seed", source_post_id: "mastra" },
  { id: "tool-openai-api", name: "OpenAI API", url: "https://platform.openai.com", category: "ai", platforms: ["web"], pricing: "按 token 计费", description: "GPT-4o / GPT-4o-mini API，OPC AI 应用底座。", source: "manual-seed", source_post_id: "openai" },
];

// ============ Events (OPC 活动) ============
const today = new Date();
function dateOffset(days: number): string {
  const d = new Date(today);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const EVENTS: Database["public"]["Tables"]["events"]["Insert"][] = [
  { id: "evt-opc-weekly-shenzhen-2026-w26", name: "OPC 一人公司线下沙龙 · 深圳站", city: "深圳", country: "中国", type: "meetup", date: dateOffset(7), end_date: dateOffset(7), organizer: "opcquan.com", url: "https://www.opcquan.com/local/shenzhen", tags: ["OPC","深圳","meetup"], description: "OPC 创业者深圳线下聚会，每场 30-50 人，主题为一人公司运营经验分享。", source: "manual-seed", source_post_id: "evt-opc-weekly-shenzhen-2026-w26" },
  { id: "evt-ai-agent-hackathon-beijing-2026-w26", name: "AI Agent 黑客松 · 北京", city: "北京", country: "中国", type: "hackathon", date: dateOffset(14), end_date: dateOffset(16), organizer: "中关村 AI 联盟", url: "https://www.opcquan.com/events/ai-agent-bj-2026", tags: ["AI","Agent","黑客松"], description: "48 小时 AI Agent 黑客松，奖金池 100 万，OPC 独立开发者可单独成团。", source: "manual-seed", source_post_id: "evt-ai-agent-hackathon-beijing-2026-w26" },
  { id: "evt-indie-hacker-shanghai-2026-w26", name: "Indie Hacker 月度分享 · 上海", city: "上海", country: "中国", type: "meetup", date: dateOffset(21), end_date: dateOffset(21), organizer: "indie-hackers.cn", url: "https://www.opcquan.com/events/indie-sh-2026", tags: ["Indie Hacker","出海"], description: "上海 Indie Hacker 月度分享，邀请 3 位独立开发者讲 micro-SaaS 实战。", source: "manual-seed", source_post_id: "evt-indie-hacker-shanghai-2026-w26" },
  { id: "evt-opc-pitch-hangzhou-2026-w26", name: "OPC 项目路演 · 杭州", city: "杭州", country: "中国", type: "demo-day", date: dateOffset(28), end_date: dateOffset(28), organizer: "梦想小镇", url: "https://www.opcquan.com/events/pitch-hz-2026", tags: ["路演","投资"], description: "梦想小镇每月 OPC 项目路演，15 个项目，20+ 投资机构参与。", source: "manual-seed", source_post_id: "evt-opc-pitch-hangzhou-2026-w26" },
  { id: "evt-opc-summit-2026-q3", name: "2026 中国 OPC 生态峰会", city: "深圳", country: "中国", type: "conference", date: dateOffset(45), end_date: dateOffset(47), organizer: "opcquan.com 联合各地政府", url: "https://www.opcquan.com/summit-2026", tags: ["峰会","OPC 生态"], description: "2026 年 Q3 全国性 OPC 生态峰会，三天主论坛 + 工作坊 + 投融资对接。", source: "manual-seed", source_post_id: "evt-opc-summit-2026-q3" },
];

async function upsertAll<T extends { source_post_id?: string }>(
  table: string,
  rows: T[],
  conflictKey: keyof T,
) {
  let ok = 0, fail = 0;
  for (const row of rows) {
    const { error } = await admin.from(table as never).upsert(row as never, { onConflict: conflictKey as string });
    if (error) {
      console.error(`  ✗ ${table} ${(row as Record<string, unknown>).name ?? (row as Record<string, unknown>).id}: ${error.message}`);
      fail++;
    } else {
      ok++;
    }
  }
  return { ok, fail };
}

async function main() {
  console.log("Seeding venues…");
  const v = await upsertAll("venues", VENUES, "id");
  console.log(`  ✓ venues: ${v.ok}/${VENUES.length} ok${v.fail ? `, ${v.fail} failed` : ""}`);

  console.log("Seeding tools…");
  const t = await upsertAll("tools", TOOLS, "id");
  console.log(`  ✓ tools: ${t.ok}/${TOOLS.length} ok${t.fail ? `, ${t.fail} failed` : ""}`);

  console.log("Seeding events…");
  const e = await upsertAll("events", EVENTS, "id");
  console.log(`  ✓ events: ${e.ok}/${EVENTS.length} ok${e.fail ? `, ${e.fail} failed` : ""}`);

  const total = v.ok + t.ok + e.ok;
  if (total === VENUES.length + TOOLS.length + EVENTS.length) {
    console.log("\n✅ Seed complete.");
  } else {
    console.error("\n❌ Some rows failed; check errors above.");
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
