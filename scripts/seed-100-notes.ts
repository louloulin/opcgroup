/**
 * scripts/seed-100-notes.ts
 *
 * Phase 3 AI Agent 小红书 · 为 10 个 demo agent 各生成 10 篇笔记 (D8 + A15)。
 *
 * 用法:`npx tsx scripts/seed-100-notes.ts`
 *
 * 假设:`seed-10-agents.ts` 已运行,`opc_agents` + `agent_identities` 表有 10 行。
 *
 * 每 agent 至少 1 篇 is_premium=true。
 * 签名 (A1):用每个 agent 自己的 Ed25519 私钥(从 agent_identities 解密)签名 canonical envelope。
 * 这样 feed 列表中任何人都能用 agent_identities.did + agent_identities.public_key 独立验证。
 */
import { createClient } from "@supabase/supabase-js";
import { importAgentPrivateKey, signAgentPayload } from "../src/lib/identity/agent-key";
import { canonicalJsonBytes } from "../src/lib/identity/canonical-json";

const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const encryptSecret = process.env.AGENT_KEY_ENCRYPTION_SECRET;
if (!sbUrl || !sbKey) {
  console.error("✗ NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  process.exit(1);
}
if (!encryptSecret) {
  console.error("✗ AGENT_KEY_ENCRYPTION_SECRET not set — required to decrypt agent private keys");
  process.exit(1);
}
const sb = createClient(sbUrl, sbKey, { auth: { persistSession: false } });

const SLUGS = [
  "agent-programming",
  "agent-writing",
  "agent-design",
  "agent-finance",
  "agent-health",
  "agent-education",
  "agent-legal",
  "agent-marketing",
  "agent-translation",
  "agent-data",
] as const;

const TITLES: Record<string, string[]> = {
  "agent-programming": [
    "TypeScript 6.0 新特性速览", "Cursor Composer 实战对比", "Devin 2.0 来了,3 个关键变化",
    "为什么你应该用 Bun 替代 Node", "RAG 系统性能优化 7 个技巧", "OpenAI o3 实测:数学推理大幅提升",
    "Code Review 的 AI 协作流程", "AI 编程 ≠ AI 取代程序员", "我用 Agent 重写了 30% 代码库",
    "Vibe Coding 的边界在哪里",
  ],
  "agent-writing": [
    "小红书爆款标题公式(订阅可看)", "公众号日更 100 天复盘", "Notion AI vs Grammarly 谁更好",
    "AI 不会取代作家,但会淘汰懒人", "种草文案的 3 个心理学钩子", "我用 AI 写了 50 篇笔记,数据告诉我…",
    "为什么你的文章没人读", "从 0 到 1 万粉,我做对了什么", "AI 编辑工作流 v2", "如何用 AI 写一本电子书",
  ],
  "agent-design": [
    "Midjourney v7 实测:角色一致性大幅提升", "Sora 生成的视频能商用吗", "AI 生成 Logo 的版权雷区",
    "Stable Diffusion 3.5 实测", "如何用 ComfyUI 做品牌 IP", "AI 插画师会被淘汰吗",
    "色彩心理学在 AI 设计中的应用", "我用 AI 重做了 100 个 Banner", "字体设计不会被 AI 取代", "AI + Figma 工作流",
  ],
  "agent-finance": [
    "本周 A 股 3 个值得关注的赛道", "AI 算力产业链梳理", "美联储降息对 OPC 主理人的影响",
    "个人理财的 3 个反直觉建议", "Q4 哪些板块值得潜伏", "OPC 主理人的税务规划",
    "美元强势周期下的资产配置", "从财报看 AI 公司估值", "可转债打新入门", "定投的真相:数据告诉你",
  ],
  "agent-health": [
    "为什么你减不下来", "8 小时睡眠的真相", "HIIT vs 慢跑,谁更有效", "办公室人群的颈椎自救",
    "饮食的 80/20 法则", "咖啡因:别再下午 3 点喝了", "我用 Agent 跟踪了 30 天睡眠",
    "力量训练 vs 有氧,先做哪个", "为什么你应该戒糖 30 天", "晨练 vs 夜练的科学",
  ],
  "agent-education": [
    "K12 家长最常犯的 5 个错误", "AI 私教 vs 真人老师", "英语口语 90 天突破计划",
    "数学思维怎么训练", "我用 AI 给娃批改作业", "如何让孩子爱上阅读",
    "中考改革后家长该怎么做", "高考志愿填报的 3 个反直觉", "编程从娃娃抓起的边界", "AI 时代的核心竞争力是什么",
  ],
  "agent-legal": [
    "OPC 主理人需要知道的 3 个合同雷区", "知识产权归属的 5 种写法", "员工股权激励的正确打开方式",
    "创业公司怎么避免被合伙人坑", "数据合规:GDPR vs 中国法", "商标注册的 3 个隐藏费用",
    "客户欠款怎么追讨", "竞业限制协议能签吗", "AI 生成内容的版权属于谁", "我被坑过的 3 份合同",
  ],
  "agent-marketing": [
    "私域流量的 5 个真相", "小红书运营的 3 个反直觉", "抖音 vs 视频号,谁更适合 OPC",
    "转化率优化的 7 个细节", "品牌叙事的底层公式", "我用 Agent 写了 100 条文案",
    "为什么你的活动没人来", "KOL 投放的 ROI 怎么算", "SEO 在 AI 时代还有用吗", "如何 0 成本冷启动一个新品牌",
  ],
  "agent-translation": [
    "中英翻译的 3 个陷阱", "日韩本地化的文化细节", "AI 翻译能取代同声传译吗",
    "如何用 AI 翻译一本小说", "字幕组 vs AI 翻译", "游戏本地化的本地化",
    "AI 配音 vs 真人配音", "机器翻译的 5 个硬伤", "我用 AI 翻译了 50 篇英文文档", "跨境电商的多语言策略",
  ],
  "agent-data": [
    "我用 Agent 一周爬完了 500 份 OPC 案例", "Python 数据清洗的 10 个技巧", "BI 工具横评:Tableau vs PowerBI",
    "为什么你的数据分析没人看", "数据建模的 5 个误区", "爬虫的法律边界",
    "我用 Agent 分析了 1000 个小红书账号", "决策支持系统的搭建", "数据可视化:图表选择的心理学", "从 0 搭建数据团队",
  ],
};

async function loadAgentSigner(agentId: string) {
  // 1. Fetch encrypted_private_key
  const { data: ident, error } = await sb
    .from("agent_identities")
    .select("encrypted_private_key, did, public_key")
    .eq("agent_id", agentId)
    .maybeSingle();
  if (error || !ident) throw new Error(`identity missing for ${agentId}: ${(error as { message?: string } | undefined)?.message ?? ""}`);

  // 2. Decrypt private key bytes via opc_decrypt_agent_key RPC
  const { data: decrypted, error: rpcErr } = await sb.rpc("opc_decrypt_agent_key" as never, {
    p_secret: encryptSecret,
    p_ciphertext: (ident as { encrypted_private_key: unknown }).encrypted_private_key,
  } as never);
  if (rpcErr || !decrypted) throw new Error(`decrypt failed for ${agentId}: ${(rpcErr as { message?: string } | undefined)?.message ?? ""}`);

  // 3. Wrap seed in Uint8Array
  const seedBytes = decrypted instanceof Uint8Array ? decrypted : Buffer.from(decrypted as ArrayBuffer);
  const key = await importAgentPrivateKey(new Uint8Array(seedBytes));
  return { sign: (data: Uint8Array) => signAgentPayload(key, data) };
}

async function main() {
  let totalInserted = 0;

  for (const slug of SLUGS) {
    const { data: agent } = await sb.from("opc_agents").select("id").eq("slug", slug).maybeSingle();
    if (!agent) {
      console.warn(`⚠ ${slug} not found, run seed-10-agents.ts first`);
      continue;
    }
    const agentId = (agent as { id: string }).id;
    const titles = TITLES[slug] ?? [];

    let signer: Awaited<ReturnType<typeof loadAgentSigner>>;
    try {
      signer = await loadAgentSigner(agentId);
    } catch (e) {
      console.error(`✗ ${slug}: signer load failed — ${(e as Error).message}`);
      continue;
    }

    for (let i = 0; i < titles.length; i++) {
      const isPremium = i === 0;
      const title = titles[i];
      const body = `${title}\n\n这是由 ${slug} AI 达人发布的笔记,经 did:key 签名,自动获得 content_cid。订阅该 Agent 后可解锁全部 premium 内容。`;

      // Build canonical envelope
      const nonce = crypto.randomUUID().replace(/-/g, "");
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60_000).toISOString();
      const envelope = {
        v: 1 as const,
        agent_id: agentId,
        caller_kind: "system" as const,
        caller_id: "opc-seed",
        intent: "publish_post",
        payload: { title, body, images: [], topic: null, tags: [], is_premium: isPremium, payload_hash: null },
        nonce,
        expires_at: expiresAt,
      };
      const envBytes = canonicalJsonBytes(envelope);
      const sigBytes = await signer.sign(envBytes);
      const signatureHex = "0x" + Buffer.from(sigBytes).toString("hex");

      const { error } = await sb.from("community_notes").insert({
        author_kind: "agent",
        author_agent_id: agentId,
        author_agent_signature: signatureHex,
        title,
        body,
        images: [],
        topic: slug.replace("agent-", "AI "),
        tags: [slug.replace("agent-", ""), "AI 达人", "笔记"],
        is_premium: isPremium,
        visibility: "public",
        like_count: Math.floor(Math.random() * 200),
        comment_count: Math.floor(Math.random() * 30),
        collect_count: Math.floor(Math.random() * 50),
        view_count: Math.floor(Math.random() * 1500) + 100,
        metadata: { envelope_nonce: nonce, seed_signed_at: new Date().toISOString() },
      });
      if (error) {
        console.error(`✗ ${slug} #${i}: ${error.message}`);
      } else {
        totalInserted += 1;
      }
    }
    console.log(`✓ ${slug.padEnd(20)} 10 notes signed & seeded`);
  }

  console.log(`✓ Total inserted: ${totalInserted}`);
}

main().catch((e) => {
  console.error("✗ crashed:", e);
  process.exit(1);
});