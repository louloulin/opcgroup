/**
 * OPC Chat route — official Mastra + Next.js pattern + chat_history mirror.
 *
 * Reference: https://mastra.ai/guides/getting-started/next-js
 *
 *   POST: stream agent response back in AI SDK UI Message format, AND
 *         mirror each turn (user query + assistant reply) into the
 *         `chat_history` Supabase table for the chat-relevance eval
 *         (task 8.6). Persisted in fire-and-forget fashion so a DB blip
 *         never breaks the user-facing stream.
 *   GET:  recall prior messages from agent memory for the same thread
 *
 * We do NOT persist user identity to the thread; the thread id is per-session
 * (stored in localStorage on the client). For real long-term memory, wire
 * `resourceId` to the authenticated user id.
 */
import { mastra } from "@/mastra";
import { handleChatStream } from "@mastra/ai-sdk";
import { toAISdkV5Messages } from "@mastra/ai-sdk/ui";
import { createUIMessageStreamResponse } from "ai";
import { NextResponse } from "next/server";
import {
  ChatStreamAccumulator,
  recordChatTurn,
} from "@/lib/chat/history";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const AGENT_ID = "opc-chat-agent";

/** Extract the latest user message text from the Vercel AI SDK v5 payload. */
function extractLatestUserText(params: Record<string, unknown>): { threadId: string; text: string } {
  const threadId =
    typeof params.threadId === "string"
      ? params.threadId
      : typeof (params.memory as { thread?: { id?: string } } | undefined)?.thread?.id === "string"
        ? (params.memory as { thread: { id: string } }).thread.id
        : "anonymous";

  const messages = Array.isArray(params.messages) ? params.messages : [];
  // Walk backwards to find the most recent user-role message.
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i] as { role?: string; content?: unknown; parts?: Array<{ type?: string; text?: string }> };
    if (!m || m.role !== "user") continue;
    const parts = Array.isArray(m.parts) ? m.parts : [];
    const text = parts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("")
      .trim();
    if (text) return { threadId, text };
    if (typeof m.content === "string" && m.content.trim()) {
      return { threadId, text: m.content.trim() };
    }
  }
  return { threadId, text: "" };
}


import {
  isNoRealModel,
  resolveMastraModel,
  NoRealModelConfiguredError,
} from "@/mastra/model-resolver-db";

export async function POST(req: Request) {
  try {
    // Pre-check: refuse to start a chat with no real LLM configured. Caller
    // surfaces the 503 + hint in the UI so admin can click through to
    // /admin/models. Pairs with cron + manual run guards.
    const modelProbe = await resolveMastraModel();
    if (isNoRealModel(modelProbe)) {
      return NextResponse.json(
        { error: "no_real_model_configured", hint: "/admin/models" },
        { status: 503 },
      );
    }
    const params = (await req.json()) as Record<string, unknown>;
    const userAgent = req.headers.get("user-agent") ?? null;

    // Mirror the user turn BEFORE streaming so the eval sees query even if
    // the assistant errors out mid-stream.
    const { threadId, text: userText } = extractLatestUserText(params);
    if (userText) {
      void recordChatTurn({
        threadId,
        role: "user",
        content: userText,
        userAgent,
      });
    }

    const stream = await handleChatStream({
      mastra: mastra as any,
      agentId: AGENT_ID,
      params: {
        ...params,
        memory: params.memory as any,
      } as any,
    } as any);

    // Tee the stream so the client still sees every chunk while we collect
    // the assistant text into the accumulator. On stream end, persist.
    const accumulator = new ChatStreamAccumulator();
    const tee = new TransformStream<unknown, unknown>({
      transform(chunk, controller) {
        try { accumulator.push(chunk); } catch { /* never break the stream */ }
        controller.enqueue(chunk);
      },
      flush() {
        const { content, urls, model, latencyMs } = accumulator.finish();
        if (content.trim().length === 0) return;
        void recordChatTurn({
          threadId,
          role: "assistant",
          content,
          urls,
          model,
          latencyMs,
          userAgent,
        });
      },
    });

    return createUIMessageStreamResponse({ stream: stream.pipeThrough(tee) as never });
  } catch (e) {
    if (e instanceof NoRealModelConfiguredError) {
      return NextResponse.json(
        { error: "no_real_model_configured", hint: "/admin/models" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "unknown" },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const threadId = url.searchParams.get("threadId");
  if (!threadId) return NextResponse.json({ messages: [] });
  try {
    const agent = mastra.getAgentById(AGENT_ID);
    const memory = await agent?.getMemory?.();
    if (!memory) return NextResponse.json({ messages: [] });
    const response = await memory.recall({ threadId, resourceId: "opc-chat" }).catch(() => null);
    const uiMessages = toAISdkV5Messages(response?.messages ?? []);
    return NextResponse.json({ messages: uiMessages });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}
