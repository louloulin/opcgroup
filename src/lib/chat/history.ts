/**
 * chat_history persistence helpers.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change · task 8.6.
 *
 * Writes are best-effort and never throw to the caller. The chat route is
 * on the user-facing critical path; if the DB is unavailable we log and
 * return rather than failing the stream.
 */
import { getAdminClient } from "@/lib/supabase/admin";

export type ChatTurn = {
  threadId: string;
  role: "user" | "assistant" | "system";
  content: string;
  urls?: string[];
  toolCalls?: unknown[];
  model?: string | null;
  latencyMs?: number | null;
  userAgent?: string | null;
};

const URL_RE = /https?:\/\/[^\s)\]}>"']+/g;

/** Extract URLs from a piece of text. Deduplicates while preserving order. */
export function extractUrls(text: string): string[] {
  const found = text.match(URL_RE) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of found) {
    const trimmed = u.replace(/[.,;:!?)]+$/, "");
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * Persist a single chat turn. Returns the inserted id, or null on failure.
 *
 * Errors are logged via console.warn so the chat route can stay on the hot
 * path without try/catch on every call.
 */
export async function recordChatTurn(turn: ChatTurn): Promise<string | null> {
  const admin = getAdminClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin
      .from("chat_history")
      .insert({
        thread_id: turn.threadId,
        role: turn.role,
        content: turn.content,
        urls: turn.urls ?? extractUrls(turn.content),
        tool_calls: (turn.toolCalls ?? []) as any,
        model: turn.model ?? null,
        latency_ms: turn.latencyMs ?? null,
        user_agent: turn.userAgent ?? null,
      })
      .select("id")
      .single();
    if (error || !data) {
      console.warn(
        `[chat/history] insert failed role=${turn.role} thread=${turn.threadId}:`,
        error?.message ?? "no data",
      );
      return null;
    }
    return data.id as string;
  } catch (e) {
    console.warn(
      `[chat/history] unexpected error role=${turn.role}:`,
      e instanceof Error ? e.message : e,
    );
    return null;
  }
}

/**
 * Accumulator for collecting text + URLs out of a UIMessageChunk stream.
 * It does not parse every chunk shape — it looks for the common text-delta
 * properties emitted by the Vercel AI SDK v5 and tolerates missing ones.
 */
export class ChatStreamAccumulator {
  private text = "";
  private urls: string[] = [];
  private seenUrls = new Set<string>();
  private startedAt = Date.now();
  private model: string | null = null;

  push(chunk: unknown): void {
    if (!chunk || typeof chunk !== "object") return;
    const c = chunk as Record<string, unknown>;
    // text-delta chunks carry the streaming text in one of these fields
    const t =
      typeof c.delta === "string"
        ? c.delta
        : typeof c.text === "string"
          ? c.text
          : typeof c.inputTextDelta === "string"
            ? c.inputTextDelta
            : typeof c.textDelta === "string"
              ? c.textDelta
              : null;
    if (t) {
      this.text += t;
      for (const u of extractUrls(t)) {
        if (this.seenUrls.has(u)) continue;
        this.seenUrls.add(u);
        this.urls.push(u);
      }
    }
    // First-seen model id, if the provider exposes it on any chunk
    if (!this.model) {
      const m = c.model ?? c.providerMetadata ?? null;
      if (typeof m === "string") this.model = m;
    }
  }

  finish(): { content: string; urls: string[]; model: string | null; latencyMs: number } {
    return {
      content: this.text,
      urls: this.urls,
      model: this.model,
      latencyMs: Date.now() - this.startedAt,
    };
  }
}
