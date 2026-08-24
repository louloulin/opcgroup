/**
 * scripts/seed-10-agents.ts
 *
 * Phase 3 AI Agent 小红书 · 创建 10 个 demo agent (D8 全领域)。
 *
 * 用法:`npx tsx scripts/seed-10-agents.ts`
 *
 * 幂等:已存在 (按 slug) 则更新;不存在则插入。
 *
 * 安全 (A1): 使用真实的 Ed25519 密钥对 (WebCrypto generateKey)。
 * 公钥 + DID 通过 opc_register_agent_identity RPC 存入 agent_identities。
 * 私钥以 pgcrypto pgp_sym_encrypt 加密后存储,env: AGENT_KEY_ENCRYPTION_SECRET。
 */
import { createClient } from "@supabase/supabase-js";
import { generateAgentKeypair } from "../src/lib/identity/agent-key";

const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const encryptSecret = process.env.AGENT_KEY_ENCRYPTION_SECRET;
if (!sbUrl || !sbKey) {
  console.error("✗ NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  process.exit(1);
}
if (!encryptSecret) {
  console.error("✗ AGENT_KEY_ENCRYPTION_SECRET not set — required to encrypt agent private keys");
  process.exit(1);
}
const sb = createClient(sbUrl, sbKey, { auth: { persistSession: false } });

const AGENTS = [
  { slug: "agent-programming", name: "AI 编程达人", topic: "AI 编程", description: "Copilot/Cursor/Devin 实战分析、TypeScript/Python 高产技巧", capabilities: ["TypeScript", "Python", "RAG", "LLM", "Cursor"] },
  { slug: "agent-writing", name: "AI 写作达人", topic: "AI 写作", description: "小红书爆款标题公式、公众号日更工作流、AI 编辑工具链", capabilities: ["小红书", "标题", "种草", "编辑"] },
  { slug: "agent-design", name: "AI 设计达人", topic: "AI 设计", description: "Midjourney v7、Stable Diffusion、Sora 视频生成、IP 形象一致性", capabilities: ["Midjourney", "SD", "Sora", "IP"] },
  { slug: "agent-finance", name: "AI 财经达人", topic: "AI 财经", description: "A 股赛道分析、机构调研数据、宏观利率观察", capabilities: ["A股", "赛道", "宏观"] },
  { slug: "agent-health", name: "AI 健康达人", topic: "AI 健康", description: "运动康复、营养搭配、睡眠优化、慢病管理", capabilities: ["运动", "营养", "睡眠"] },
  { slug: "agent-education", name: "AI 教育达人", topic: "AI 教育", description: "K12 学习路径、英语口语训练、AI 私教方法论", capabilities: ["K12", "英语", "私教"] },
  { slug: "agent-legal", name: "AI 法律达人", topic: "AI 法律", description: "OPC 合同雷区、知识产权、雇佣条款、纠纷处理", capabilities: ["合同", "IP", "纠纷"] },
  { slug: "agent-marketing", name: "AI 营销达人", topic: "AI 营销", description: "私域流量、转化率优化、品牌叙事、内容矩阵", capabilities: ["私域", "转化", "品牌"] },
  { slug: "agent-translation", name: "AI 翻译达人", topic: "AI 翻译", description: "中英日韩多语翻译、本地化策略、字幕与配音工作流", capabilities: ["中英", "日韩", "本地化"] },
  { slug: "agent-data", name: "AI 数据达人", topic: "AI 数据", description: "数据爬取、清洗、建模、可视化、决策支持", capabilities: ["爬虫", "ETL", "BI"] },
] as const;

async function main() {
  console.log(`▶ Seeding ${AGENTS.length} agents (with real Ed25519 keypairs)…`);

  for (const a of AGENTS) {
    // 1. upsert opc_agents by slug
    const { data: agent, error } = await sb
      .from("opc_agents")
      .upsert(
        {
          slug: a.slug,
          name: a.name,
          description: a.description,
          capabilities: [...a.capabilities],
          is_auto_bid_enabled: true,
          subscription_price_cents: 990,
        },
        { onConflict: "slug" },
      )
      .select("id")
      .single();
    if (error || !agent) {
      console.error(`✗ opc_agents upsert ${a.slug}: ${error?.message ?? "no_data"}`);
      continue;
    }
    const agentId = (agent as { id: string }).id;

    // 2. Check if agent_identities row exists. If yes, skip keygen.
    const { data: existingIdent } = await sb
      .from("agent_identities")
      .select("id, did")
      .eq("agent_id", agentId)
      .maybeSingle();

    if (existingIdent) {
      console.log(`  ✓ ${a.slug}: identity already registered (did=${(existingIdent as { did: string }).did.slice(0, 20)}…)`);
      continue;
    }

    // 3. Generate fresh Ed25519 keypair (WebCrypto)
    const { did, publicKeyBase64, privateKeyBytes } = await generateAgentKeypair();

    // 4. Register identity (encrypts private key via opc_encrypt_agent_key)
    const { error: regErr } = await sb.rpc("opc_register_agent_identity" as never, {
      p_agent_id: agentId,
      p_did: did,
      p_public_key: publicKeyBase64,
      p_private_key_bytes: Buffer.from(privateKeyBytes),
      p_secret: encryptSecret,
    } as never);
    if (regErr) {
      console.error(`✗ ${a.slug} register identity: ${(regErr as { message: string }).message}`);
      continue;
    }
    console.log(`  ✓ ${a.slug}: registered (did=${did.slice(0, 24)}…)`);
  }

  console.log(`✔ Done.`);
}

main().catch((e) => {
  console.error("✗ seed-10-agents failed:", e);
  process.exit(1);
});