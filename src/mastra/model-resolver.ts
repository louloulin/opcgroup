/**
 * Model resolver for Mastra agents.
 *
 * Resolution order:
 *   1. DEEPSEEK_API_KEY env → deepseek/deepseek-chat
 *   2. MINIMAX_API_KEY env → custom OpenAI-compatible
 *   3. OPENAI_API_KEY env → openai/gpt-4o-mini
 *   4. ANTHROPIC_API_KEY env → anthropic/claude-3-5-haiku-latest
 *   5. Fallback → openai/gpt-4o-mini (will error if no key, but Mastra handles gracefully)
 *
 * For DeepSeek and MiniMax, we use the object form with custom URL
 * since they are OpenAI-compatible.
 */

type ModelSpec = string | {
  url: string;
  id: string;
  apiKey: string;
  headers?: Record<string, string>;
};

export function resolveModelFromEnvOrDB(): ModelSpec {
  // DeepSeek (OpenAI-compatible)
  if (process.env.DEEPSEEK_API_KEY) {
    return {
      url: "https://api.deepseek.com",
      id: "deepseek/deepseek-chat",
      apiKey: process.env.DEEPSEEK_API_KEY,
    };
  }

  // MiniMax (OpenAI-compatible v2 endpoint)
  if (process.env.MINIMAX_API_KEY) {
    return {
      url: "https://api.minimax.chat/v1",
      id: "minimax/MiniMax-ABAB6.5s-chat",
      apiKey: process.env.MINIMAX_API_KEY,
    };
  }

  // OpenAI
  if (process.env.OPENAI_API_KEY) {
    return "openai/gpt-4o-mini";
  }

  // Anthropic
  if (process.env.ANTHROPIC_API_KEY) {
    return "anthropic/claude-3-5-haiku-latest";
  }

  // Default fallback — will fail gracefully in Mastra
  return "openai/gpt-4o-mini";
}
