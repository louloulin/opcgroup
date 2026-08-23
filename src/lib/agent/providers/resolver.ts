/**
 * Dynamic model resolver.
 *
 * Resolution order:
 *   1. ai_models table WHERE is_default=true AND enabled=true (admin-managed)
 *   2. env vars (OPENAI_API_KEY / ANTHROPIC_API_KEY / DEEPSEEK_API_KEY / MINIMAX_API_KEY)
 *   3. null (callers must fall back to rule-based)
 *
 * Cached per-request via React `cache` so multiple calls in one RSC don't hammer the DB.
 */
import { cache } from "react";
import { getAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_BASE_URL, type ProviderName, type ResolvedModel } from "./types";

const ENV_MAP: Record<ProviderName, { envVar: string; defaultModel: string }> = {
  openai:    { envVar: "OPENAI_API_KEY",    defaultModel: "gpt-4o-mini" },
  anthropic: { envVar: "ANTHROPIC_API_KEY", defaultModel: "claude-3-5-haiku-latest" },
  deepseek:  { envVar: "DEEPSEEK_API_KEY",  defaultModel: "deepseek-chat" },
  minimax:   { envVar: "MINIMAX_API_KEY",   defaultModel: "MiniMax-ABAB6.5s-chat" },
  custom:    { envVar: "",                  defaultModel: "" },
};

/**
 * Pick the first env-configured provider in priority order.
 * Priority: openai → anthropic → deepseek → minimax.
 */
function fromEnv(): ResolvedModel | null {
  for (const p of ["openai", "anthropic", "deepseek", "minimax"] as ProviderName[]) {
    const m = ENV_MAP[p];
    if (p === "minimax") {
      // MiniMax API keys often start with a specific prefix; accept any non-empty value.
      if (process.env[m.envVar]) {
        return { id: null, source: "env", provider: p, model_name: process.env.LLM_MODEL || m.defaultModel, base_url: DEFAULT_BASE_URL[p], api_key: process.env[m.envVar] ?? null, max_tokens: 2048, temperature: 0 };
      }
    } else if (process.env[m.envVar]) {
      return {
        id: null,
        source: "env",
        provider: p,
        model_name: process.env.LLM_MODEL || m.defaultModel,
        base_url: process.env.LLM_BASE_URL || DEFAULT_BASE_URL[p],
        api_key: process.env[m.envVar] ?? null,
        max_tokens: 2048,
        temperature: 0,
      };
    }
  }
  return null;
}

export const resolveModel = cache(async (): Promise<ResolvedModel | null> => {
  const admin = getAdminClient();
  if (admin) {
    const { data } = await admin
      .from("ai_models")
      .select("id,label,provider,model_name,base_url,api_key,max_tokens,temperature")
      .eq("enabled", true)
      .eq("is_default", true)
      .maybeSingle();
    if (data && data.api_key && !data.api_key.startsWith("__set_")) {
      return {
        id: data.id,
        source: "db",
        provider: data.provider as ProviderName,
        model_name: data.model_name,
        base_url: data.base_url ?? DEFAULT_BASE_URL[data.provider as ProviderName],
        api_key: data.api_key,
        max_tokens: data.max_tokens ?? 2048,
        temperature: Number(data.temperature ?? 0),
        label: data.label,
      };
    }
  }
  return fromEnv();
});

/**
 * Force-fresh lookup (no cache). Used by /admin/models status updates.
 */
export async function resolveModelFresh(): Promise<ResolvedModel | null> {
  return resolveModel(); // cache is per-request, this is fine for non-RSC calls
}
