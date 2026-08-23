/**
 * Anthropic Messages API adapter.
 * Different wire format from OpenAI: { messages, system, max_tokens, ... }
 * Endpoint: POST {base_url}/v1/messages
 * Auth: x-api-key header (not Bearer)
 */
import type { ChatMessage, ChatOptions, ChatResult } from "../types";
import { DEFAULT_BASE_URL } from "../types";

export async function chatCompleteAnthropic(
  base_url: string | null,
  model_name: string,
  api_key: string,
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<ChatResult> {
  const url = (base_url || DEFAULT_BASE_URL.anthropic).replace(/\/+$/, "");
  const endpoint = `${url}/v1/messages`;
  const maxTokens = opts.max_tokens ?? 2048;
  const temperature = opts.temperature ?? 0;
  const started = Date.now();

  const system = messages.find((m) => m.role === "system")?.content;
  const convo: { role: "user" | "assistant"; content: string }[] = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const body: Record<string, unknown> = {
    model: model_name,
    max_tokens: maxTokens,
    temperature,
    messages: convo,
  };
  if (system) body.system = system;

  const r = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": api_key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
    signal: opts.signal ?? AbortSignal.timeout(60_000),
  });
  if (!r.ok) {
    const err = await r.text().catch(() => r.statusText);
    throw new Error(`anthropic API error ${r.status}: ${err.slice(0, 300)}`);
  }
  const j = await r.json();
  const content = j.content?.[0]?.text ?? "";
  return {
    content: String(content),
    raw: j,
    provider: "anthropic",
    model_name,
    duration_ms: Date.now() - started,
    usage: j.usage,
  };
}
