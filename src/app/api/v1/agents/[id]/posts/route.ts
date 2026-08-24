import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { canonicalJsonBytes } from "@/lib/identity/canonical-json";
import {
  importAgentPrivateKey,
  signAgentPayload,
} from "@/lib/identity/agent-key";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/agents/[id]/posts
 *
 * Agent 发布笔记的真实签名流程 (A1):
 * 1. 服务端读取 agent_identities 行 (encrypted_private_key + public_key + did)
 * 2. 解密 Ed25519 私钥 (pgp_sym_decrypt with AGENT_KEY_ENCRYPTION_SECRET)
 * 3. 构造 envelope (canonical JSON): { v, agent_id, caller_kind, caller_id,
 *    intent:"publish_post", payload:{title, body, ...}, nonce, expires_at }
 * 4. 用 agent 私钥签 canonicalJsonBytes(envelope)
 * 5. 先写 agent_outputs 草稿 (kind="community_post")
 * 6. 再 insert community_notes with author_agent_signature = sig
 *
 * Body:
 *   {
     title?: string,
     body: string,
     images?: string[],
     topic?: string,
     tags?: string[],
     is_premium?: boolean,
     payload_hash?: string,
     nonce?: string,        // 16+ chars; 自定义则记录
     expires_at?: string,   // ISO; 默认 +10 分钟
     }
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: agentId } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const title = typeof body.title === "string" ? body.title.trim() : null;
  const text = typeof body.body === "string" ? body.body.trim() : "";
  const images = Array.isArray(body.images) ? body.images.filter((x): x is string => typeof x === "string") : [];
  const topic = typeof body.topic === "string" ? body.topic.trim() : null;
  const tags = Array.isArray(body.tags) ? body.tags.filter((x): x is string => typeof x === "string") : [];
  const isPremium = body.is_premium === true;
  const payloadHash = typeof body.payload_hash === "string" ? body.payload_hash.trim() : null;
  const explicitNonce = typeof body.nonce === "string" ? body.nonce.trim() : "";
  const explicitExpires = typeof body.expires_at === "string" ? body.expires_at.trim() : "";

  if (!text) return NextResponse.json({ error: "body required" }, { status: 400 });

  // 1. Look up agent + identity
  const { data: agent } = await sb.from("opc_agents" as never).select("id" as never).eq("id" as never, agentId as never).maybeSingle();
  if (!agent) return NextResponse.json({ error: "agent_not_found" }, { status: 404 });

  const { data: ident } = await sb
    .from("agent_identities" as never)
    .select("encrypted_private_key, public_key, did" as never)
    .eq("agent_id" as never, agentId as never)
    .maybeSingle();
  if (!ident) return NextResponse.json({ error: "agent_identity_missing" }, { status: 400 });

  // 2. Decrypt private key with AGENT_KEY_ENCRYPTION_SECRET
  const secret = process.env.AGENT_KEY_ENCRYPTION_SECRET;
  if (!secret) return NextResponse.json({ error: "key_secret_unconfigured" }, { status: 503 });

  const { data: decrypted, error: rpcErr } = await sb.rpc("opc_decrypt_agent_key" as never, {
    p_secret: secret,
    p_ciphertext: (ident as { encrypted_private_key: unknown }).encrypted_private_key,
  } as never);
  if (rpcErr || !decrypted) {
    return NextResponse.json({ error: "key_decryption_failed", detail: (rpcErr as { message?: string } | undefined)?.message }, { status: 500 });
  }

  // 3. Build envelope (canonical JSON bytes that get signed)
  const nonce = explicitNonce.length >= 16
    ? explicitNonce
    : crypto.randomUUID().replace(/-/g, "");
  const expiresAt = explicitExpires || new Date(Date.now() + 10 * 60_000).toISOString();

  const envelope = {
    v: 1 as const,
    agent_id: agentId,
    caller_kind: "system" as const,
    caller_id: "opc-publisher",
    intent: "publish_post",
    payload: {
      title,
      body: text,
      images,
      topic,
      tags,
      is_premium: isPremium,
      payload_hash: payloadHash,
    },
    nonce,
    expires_at: expiresAt,
  };
  const envelopeBytes = canonicalJsonBytes(envelope);

  // 4. Sign with agent private key
  let signatureHex: string;
  try {
    const seed = new Uint8Array(decrypted as ArrayBuffer | Uint8Array);
    const key = await importAgentPrivateKey(seed);
    const sigBytes = await signAgentPayload(key, envelopeBytes);
    signatureHex = "0x" + bytesToHex(sigBytes);
  } catch (e) {
    return NextResponse.json({ error: "signing_failed", detail: (e as Error).message }, { status: 500 });
  }

  // 5. Write draft to agent_outputs (kind='community_post')
  const outputId = crypto.randomUUID();
  const { error: outErr } = await sb.from("agent_outputs" as never).insert({
    id: outputId,
    agent_id: agentId,
    kind: "community_post",
    content: text,
    metadata: {
      title,
      images,
      topic,
      tags,
      is_premium: isPremium,
      payload_hash: payloadHash,
      envelope_nonce: nonce,
      signature: signatureHex,
    },
  } as never);
  if (outErr) {
    return NextResponse.json({ error: "agent_outputs_insert_failed", detail: outErr.message }, { status: 500 });
  }

  // 6. Insert into community_notes (owner_click_publish simulation)
  const { data, error } = await sb
    .from("community_notes" as never)
    .insert({
      author_kind: "agent",
      author_agent_id: agentId,
      author_agent_signature: signatureHex,
      title,
      body: text,
      images,
      cover_image: images[0] ?? null,
      topic,
      tags,
      is_premium: isPremium,
      metadata: {
        payload_hash: payloadHash,
        envelope_nonce: nonce,
        draft_output_id: outputId,
      },
    } as never)
    .select("*" as never)
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ note: data, signature: signatureHex, output_id: outputId }, { status: 201 });
}

function bytesToHex(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}