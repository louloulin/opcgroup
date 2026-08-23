/**
 * Provider-agnostic LLM types.
 *
 * Resolution order (resolver.ts):
 *   1. ai_models table  (admin-managed, runtime-switchable)
 *   2. env vars         (OPENAI_API_KEY / ANTHROPIC_API_KEY / DEEPSEEK_API_KEY / MINIMAX_API_KEY)
 *   3. fallback rule-based (no network)
 */
export type ProviderName = "openai" | "anthropic" | "deepseek" | "minimax" | "custom";

export type ResolvedModel = {
  id: string | null;             // DB row id (null when from env)
  source: "db" | "env" | "none"; // where it came from
  provider: ProviderName;
  model_name: string;
  base_url: string | null;
  api_key: string | null;
  max_tokens: number;
  temperature: number;
  label?: string;
};

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ChatOptions = {
  max_tokens?: number;
  temperature?: number;
  response_format_json?: boolean;
  signal?: AbortSignal;
};

export type ChatResult = {
  content: string;
  raw?: unknown;
  provider: ProviderName;
  model_name: string;
  duration_ms: number;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
};

/**
 * Hard-coded default base URLs per provider.
 * Override via the `base_url` column in `ai_models`.
 */
export const DEFAULT_BASE_URL: Record<ProviderName, string> = {
  openai:    "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
  deepseek:  "https://api.deepseek.com/v1",
  minimax:   "https://api.minimax.io/v1",
  custom:    "",
};
