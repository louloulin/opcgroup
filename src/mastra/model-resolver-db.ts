/**
 * Dynamic Mastra model resolver backed by the `ai_models` DB table.
 *
 * Unlike `model-resolver.ts` (which only reads env vars at module-init time),
 * this resolver fetches the current default model from Supabase on every call,
 * so admin-side changes in /admin/models take effect for the Mastra agents
 * (opc-discovery-agent, opc-chat-agent) without redeploying.
 *
 * Resolution order:
 *   1. ai_models WHERE is_default=true AND enabled=true AND api_key is real
 *   2. env vars (DEEPSEEK / OPENAI / ANTHROPIC / MINIMAX)
 *   3. { kind: "none", reason: "no_real_model_configured" } (sentinel)
 *
 * Callers SHOULD treat the sentinel as a hard error and surface
 * "no_real_model_configured" to the user/admin — running with no real
 * LLM means the agent is silently no-op'ing.
 */
import { getAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_BASE_URL, type ProviderName } from "@/lib/agent/providers/types";

export type ModelSpec = string | {
  url: string;
  id: string;
  apiKey: string;
  headers?: Record<string, string>;
};

export type NoRealModel = { kind: "none"; reason: "no_real_model_configured" };
export type ResolveResult = ModelSpec | NoRealModel;

const ENV_PRIORITY: { provider: ProviderName; envVar: string; id: string; url: string }[] = [
  { provider: "deepseek",  envVar: "DEEPSEEK_API_KEY",  id: "deepseek/deepseek-chat",  url: "https://api.deepseek.com/v1" },
  { provider: "minimax",   envVar: "MINIMAX_API_KEY",   id: "minimax/MiniMax-ABAB6.5s-chat", url: "https://api.minimax.chat/v1" },
  { provider: "openai",    envVar: "OPENAI_API_KEY",    id: "openai/gpt-4o-mini",     url: "https://api.openai.com/v1" },
  { provider: "anthropic", envVar: "ANTHROPIC_API_KEY", id: "anthropic/claude-3-5-haiku-latest", url: "https://api.anthropic.com" },
];

function fromEnv(): ModelSpec | null {
  for (const e of ENV_PRIORITY) {
    const k = process.env[e.envVar];
    if (!k) continue;
    if (e.provider === "minimax") {
      return { url: e.url, id: e.id, apiKey: k, headers: { "X-Api-Resource-Id": "MiniMax-ABAB6.5s-chat" } };
    }
    return { url: e.url, id: e.id, apiKey: k };
  }
  return null;
}

function isPlaceholder(key: string | null | undefined): boolean {
  return !key || key.startsWith("__set_");
}

/**
 * Thrown by `withDynamicModel` (and surfaced to callers) when no real
 * default model is configured in the DB AND no env fallback is available.
 * Distinguishing "no model" from generic Mastra errors lets routes
 * return 503 + actionable hint instead of 500.
 */
export class NoRealModelConfiguredError extends Error {
  readonly code = "no_real_model_configured";
  constructor(message = "no real model configured (DB default is placeholder/empty, no env fallback)") {
    super(message);
    this.name = "NoRealModelConfiguredError";
  }
}

/**
 * Resolve the current default model from the DB; falls back to env.
 * Returns a sentinel object (NOT null) when no real model is available
 * anywhere — callers should use `isNoRealModel(r)` to branch.
 */
export async function resolveMastraModel(): Promise<ResolveResult> {
  try {
    const admin = getAdminClient();
    if (admin) {
      const { data } = await admin
        .from("ai_models")
        .select("provider,model_name,base_url,api_key")
        .eq("enabled", true)
        .eq("is_default", true)
        .maybeSingle();

      if (data && !isPlaceholder(data.api_key)) {
        const baseUrl = data.base_url || DEFAULT_BASE_URL[data.provider as ProviderName] || "";
        const id = `${data.provider}/${data.model_name}`;
        if (data.provider === "anthropic") {
          // Mastra expects anthropic models as bare id without provider prefix
          return { url: baseUrl, id: data.model_name, apiKey: data.api_key };
        }
        return { url: baseUrl, id, apiKey: data.api_key };
      }
    }
  } catch {
    // Fall through to env
  }
  const envModel = fromEnv();
  if (envModel) return envModel;
  return { kind: "none", reason: "no_real_model_configured" };
}

export function isNoRealModel(r: ResolveResult): r is NoRealModel {
  return typeof r === "object" && r !== null && "kind" in r && r.kind === "none";
}

/**
 * Synchronous env-only fallback for places where we cannot await.
 * Prefer `resolveMastraModel()` whenever possible. This helper intentionally
 * returns a default openai model rather than the sentinel because it is
 * used inside build-time imports; callers in hot paths should use
 * `resolveMastraModel()` + `isNoRealModel()`.
 */
export function resolveMastraModelFromEnv(): ModelSpec {
  return fromEnv() || "openai/gpt-4o-mini";
}
