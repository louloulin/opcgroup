"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createServerSupabase } from "./server";
import { getFingerprint } from "./fingerprint";
import type { Database } from "@/lib/database.types";

// ============ Rate limit (per-fingerprint, in-memory) ============
const _rate = new Map<string, number[]>();
function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (_rate.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    _rate.set(key, arr);
    return true;
  }
  arr.push(now);
  _rate.set(key, arr);
  return false;
}

// ============ Schemas ============
const RegistrationSchema = z.object({
  name: z.string().trim().min(1, "请填写姓名"),
  phone: z.string().trim().min(6, "请填写有效手机号"),
  email: z.string().trim().email("请填写有效邮箱"),
  identity_type: z.string().trim().min(1, "请选择身份类型"),
  business_type: z.string().trim().min(1, "请选择业务类型"),
  project_name: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().max(2000).optional().default(""),
  website: z.string().optional().default(""), // honeypot
});

export type RegistrationInput = z.infer<typeof RegistrationSchema>;
export type ActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

// ============ submitRegistrationAction ============
export async function submitRegistrationAction(
  input: RegistrationInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = RegistrationSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      (fieldErrors[key] ||= []).push(issue.message);
    }
    return { ok: false, error: "表单校验失败", fieldErrors };
  }

  // Honeypot — silent success but no insert
  if (parsed.data.website && parsed.data.website.length > 0) {
    return { ok: true, data: { id: "noop" } };
  }

  // Rate limit by IP fingerprint
  const fp = getFingerprint(await headers());
  if (isRateLimited(`reg:${fp}`, 3, 60_000)) {
    return { ok: false, error: "提交过于频繁，请稍后再试" };
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return { ok: false, error: "数据库未配置" };
  }

  const { data, error } = await supabase.rpc("submit_registration", {
    p_name: parsed.data.name,
    p_phone: parsed.data.phone,
    p_email: parsed.data.email,
    p_identity_type: parsed.data.identity_type,
    p_business_type: parsed.data.business_type,
    p_project_name: parsed.data.project_name || "",
    p_description: parsed.data.description || "",
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, data: { id: data as string } };
}

// ============ likeProductAction ============
const LikeSchema = z.object({
  productId: z.string().trim().min(1),
});

export async function likeProductAction(
  input: z.infer<typeof LikeSchema>,
): Promise<ActionResult<{ likes: number }>> {
  const parsed = LikeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "invalid product id" };
  }

  const fp = getFingerprint(await headers());
  if (isRateLimited(`like:${fp}`, 30, 60_000)) {
    return { ok: false, error: "操作过于频繁" };
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return { ok: false, error: "数据库未配置" };
  }

  const { data, error } = await supabase.rpc("like_product", {
    p_product_id: parsed.data.productId,
    p_fingerprint: fp,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/plaza");
  return { ok: true, data: { likes: data as number } };
}

// ============ view-tracking helpers (called from server components) ============
export async function recordCommunityView(communityId: string) {
  try {
    const supabase = await createServerSupabase();
    if (!supabase) return;
    const fp = getFingerprint(await headers());
    await supabase.rpc("record_community_view", {
      p_community_id: communityId,
      p_fingerprint: fp,
    });
  } catch {
    // View tracking is best-effort; never throw to the user
  }
}

export async function recordNewsView(newsId: string) {
  try {
    const supabase = await createServerSupabase();
    if (!supabase) return;
    const fp = getFingerprint(await headers());
    await supabase.rpc("record_news_view", {
      p_news_id: newsId,
      p_fingerprint: fp,
    });
  } catch {}
}

export async function recordRadarView(issueId: string) {
  try {
    const supabase = await createServerSupabase();
    if (!supabase) return;
    const fp = getFingerprint(await headers());
    await supabase.rpc("record_radar_view", {
      p_issue_id: issueId,
      p_fingerprint: fp,
    });
  } catch {}
}

export async function recordSearch(input: {
  query: string;
  source?: string;
  resultCount: number;
}) {
  try {
    if (!input.query || !input.query.trim()) return;
    const supabase = await createServerSupabase();
    if (!supabase) return;
    const fp = getFingerprint(await headers());
    await supabase.rpc("record_search", {
      p_query: input.query.trim().slice(0, 200),
      p_source: input.source || "site",
      p_result_count: input.resultCount,
      p_fingerprint: fp,
    });
  } catch {}
}

