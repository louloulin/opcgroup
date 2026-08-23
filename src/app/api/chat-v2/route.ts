/**
 * Dynamic-model chat route — multi-provider (OpenAI / Anthropic / DeepSeek / MiniMax / custom).
 *
 * Resolution order for model + API key:
 *   1. User-level preference (preferred_provider + preferred_api_key in user_metadata)
 *   2. Admin-managed model (ai_models table WHERE is_default=true AND enabled=true)
 *   3. Env vars (OPENAI_API_KEY / ANTHROPIC_API_KEY / DEEPSEEK_API_KEY / MINIMAX_API_KEY)
 *
 * Streams Server-Sent Events to the browser.
 */
import { resolveModel } from "@/lib/agent/providers";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ChatMessage, ProviderName } from "@/lib/agent/providers";
import { DEFAULT_BASE_URL } from "@/lib/agent/providers/types";
import { logError } from "@/lib/observability/log";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are the OPC Group chat assistant at opc.group — 中文优先，简短友好。

你可以做的事：
- 介绍平台模块（/communities /plaza /radar /news /events /tools /venues /agents）
- 解释数据闭环（RSS/JSON/CSV → AI Agent → 人工审核 → 发布）
- 帮用户写产品描述、活动文案等

规则：
- 不知道就说不知道，不要编造
- 涉及具体数据请引导到对应公开页
- 引用 URL 时用 markdown 链接格式`;

type Resolved = {
  id: string | null;
  source: "user" | "db" | "env" | "none";
  provider: ProviderName;
  model_name: string;
  base_url: string | null;
  api_key: string | null;
  max_tokens: number;
  temperature: number;
  label?: string;
};

async function resolveUserModel(): Promise<Resolved | null> {
  try {
    const server = await createServerSupabase();
    if (!server) return null;
    const { data: { user } } = await server.auth.getUser();
    if (!user) return null;
    const meta = user.user_metadata || {};
    const provider = meta.preferred_provider as ProviderName | undefined;
    const apiKey = meta.preferred_api_key as string | undefined;
    const model = meta.preferred_model as string | undefined;
    const baseUrl = meta.preferred_base_url as string | undefined;
    if (provider && apiKey && model) {
      return {
        id: null,
        source: "user",
        provider,
        model_name: model,
        base_url: baseUrl || DEFAULT_BASE_URL[provider] || null,
        api_key: apiKey,
        max_tokens: 2048,
        temperature: 0,
      };
    }
  } catch (e) {
    logError("chat-v2/resolveModel", e);
  }
  return null;
}

export async function POST(req: Request) {
  // Try user-level preference first, then admin/env
  const userModel = await resolveUserModel();
  const adminModel = userModel ? null : await resolveModel();
  const model = userModel || adminModel;

  const body = (await req.json().catch(() => ({}))) as {
    messages?: { role: string; content: string }[];
  };

  const userMessages = (body.messages ?? [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map<ChatMessage>((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const messages: ChatMessage[] = [{ role: "system", content: SYSTEM_PROMPT }, ...userMessages];

  if (!model || !model.api_key) {
    return streamFallbackResponse("未配置 LLM 模型。请到 /settings 配置个人 API Key，或在 .env.local 设置 OPENAI_API_KEY / DEEPSEEK_API_KEY / MINIMAX_API_KEY。");
  }

  const url = (model.base_url || "").replace(/\/+$/, "");
  const isMinimax = model.provider === "minimax";
  const endpoint = `${url}${isMinimax ? "/text/chatcompletion_v2" : model.provider === "anthropic" ? "/v1/messages" : "/chat/completions"}`;

  const upstreamHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  let upstreamBody: Record<string, unknown>;

  if (model.provider === "anthropic") {
    upstreamHeaders["x-api-key"] = model.api_key;
    upstreamHeaders["anthropic-version"] = "2023-06-01";
    upstreamBody = {
      model: model.model_name,
      max_tokens: model.max_tokens,
      temperature: model.temperature,
      messages: messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content })),
      system: messages.find((m) => m.role === "system")?.content,
      stream: true,
    };
  } else {
    upstreamHeaders.Authorization = `Bearer ${model.api_key}`;
    if (isMinimax) upstreamHeaders["X-Api-Resource-Id"] = model.model_name;
    upstreamBody = {
      model: model.model_name,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      max_tokens: model.max_tokens,
      temperature: model.temperature,
      stream: true,
    };
  }

  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: upstreamHeaders,
      body: JSON.stringify(upstreamBody),
      signal: AbortSignal.timeout(55_000),
    });
  } catch (e) {
    return streamFallbackResponse(`调用 ${model.provider}/${model.model_name} 失败：${e instanceof Error ? e.message : String(e)}`);
  }

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => upstream.statusText);
    return streamFallbackResponse(`${model.provider} API ${upstream.status}: ${errText.slice(0, 300)}`);
  }

  // Mark model used (best effort, admin models only)
  if (model.id && model.source === "db") {
    try {
      const admin = (await import("@/lib/supabase/admin")).getAdminClient();
      if (admin) {
        await admin.from("ai_models").update({ last_used_at: new Date().toISOString(), last_error: null }).eq("id", model.id);
      }
    } catch (e) {
      logError("chat-v2/clearLastError", e, { modelId: model.id });
    }
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (data: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();

      try {
        let buffer = "";
        send({ type: "model", provider: model.provider, model: model.model_name, source: model.source });

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const text = extractTextChunk(line, model.provider);
            if (text) send({ type: "text", delta: text });
          }
        }
        send({ type: "done" });
        controller.close();
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : String(e) });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
    },
  });
}

function streamFallbackResponse(text: string): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      send({ type: "model", provider: "fallback", model: "rule-based", source: "none" });
      send({ type: "text", delta: text });
      send({ type: "done" });
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" } });
}

function extractTextChunk(line: string, provider: string): string {
  const trimmed = line.trim();
  if (!trimmed) return "";
  if (provider === "anthropic") {
    if (trimmed.startsWith("event:")) return "";
    if (trimmed.startsWith("data:")) {
      const payload = trimmed.slice(5).trim();
      try {
        const j = JSON.parse(payload);
        if (j.type === "content_block_delta" && j.delta?.type === "text_delta") return String(j.delta.text);
      } catch (e) {
        logError("chat-v2/parseAnthropic", e, { payload: payload.slice(0, 80) });
      }
    }
    return "";
  }
  if (trimmed.startsWith("data:")) {
    const payload = trimmed.slice(5).trim();
    if (payload === "[DONE]") return "";
    try {
      const j = JSON.parse(payload);
      return String(j.choices?.[0]?.delta?.content ?? j.choices?.[0]?.text ?? "");
    } catch (e) {
      logError("chat-v2/parseOpenAI", e, { payload: payload.slice(0, 80) });
    }
  }
  return "";
}
