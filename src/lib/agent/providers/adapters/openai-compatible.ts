/**
 * Adapter for any OpenAI-compatible Chat Completions API.
 *
 * Works for: openai, deepseek, minimax, custom.
 *
 * MiniMax has a slightly different path (/text/chatcompletion_v2) — we branch on provider name.
 */
import type { ChatMessage, ChatOptions, ChatResult, ProviderName } from "../types";
import { DEFAULT_BASE_URL } from "../types";

export async function chatCompleteOpenAICompatible(
  provider: ProviderName,
  base_url: string | null,
  model_name: string,
  api_key: string,
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<ChatResult> {
  const url = (base_url || DEFAULT_BASE_URL[provider]).replace(/\/+$/, "");
  const isMinimax = provider === "minimax";
  const path = isMinimax ? "/text/chatcompletion_v2" : "/chat/completions";
  const endpoint = `${url}${path}`;
  const maxTokens = opts.max_tokens ?? 2048;
  const temperature = opts.temperature ?? 0;
  const started = Date.now();

  const body: Record<string, unknown> = {
    model: model_name,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    max_tokens: maxTokens,
    temperature,
    stream: false,
  };
  if (opts.response_format_json && !isMinimax) {
    body.response_format = { type: "json_object" };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${api_key}`,
  };
  if (isMinimax) headers["X-Api-Resource-Id"] = model_name;

  const r = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: opts.signal ?? AbortSignal.timeout(60_000),
  });
  if (!r.ok) {
    const err = await r.text().catch(() => r.statusText);
    throw new Error(`${provider} API error ${r.status}: ${err.slice(0, 300)}`);
  }
  const j = await r.json();
  const content = j.choices?.[0]?.message?.content ?? j.choices?.[0]?.text ?? "";
  return {
    content: String(content),
    raw: j,
    provider,
    model_name,
    duration_ms: Date.now() - started,
    usage: j.usage,
  };
}
