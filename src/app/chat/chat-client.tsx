// Auto-extracted from page.tsx; client interactivity lives here.
"use client";

/**
 * /chat — dynamic-model chat UI.
 *
 *   Uses /api/chat-v2 (Server-Sent Events) so it can switch providers at runtime
 *   without recreating the Mastra agent. Each provider (OpenAI / Anthropic /
 *   DeepSeek / MiniMax / custom) emits SSE-format streams that we parse here.
 *
 *   If no model is configured, the server returns a friendly fallback message.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Sparkles, Bot, Wrench, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChatMessage } from "@/components/chat/chat-message";
import { ChatInput } from "@/components/chat/chat-input";
import { PageTransition } from "@/components/navigation/page-transition";
import { logError } from "@/lib/observability/log";
function getOrCreateThreadId(): string {
  if (typeof window === "undefined") return "ssr-thread";
  const k = "opc-thread-id";
  let id = localStorage.getItem(k);
  if (!id) {
    id = `thread-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    localStorage.setItem(k, id);
  }
  return id;
}

type Msg = { id: string; role: "user" | "assistant"; text: string; model?: string; provider?: string };

const SUGGESTIONS = [
  "推荐上海适合独立开发者的社区",
  "找本周北京的 OPC 黑客松",
  "OPC 数据闭环是怎么工作的？",
  "AI Agent 是用什么模型驱动的？",
];
export default function ChatPage() {
  const [threadId] = useState<string>(() => getOrCreateThreadId());
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [activeModel, setActiveModel] = useState<{ provider: string; model: string; source: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const idCounter = useRef(0);
  const nextId = () => `m-${++idCounter.current}`;

  useEffect(() => () => abortRef.current?.abort(), []);

  async function send(text: string) {
    if (!text.trim() || streaming) return;
    setError(null);
    const userMsg: Msg = { id: nextId(), role: "user", text };
    const aiMsgId = nextId();
    setMessages((m) => [...m, userMsg, { id: aiMsgId, role: "assistant", text: "" }]);
    setInput("");
    setStreaming(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const history = [...messages, userMsg].slice(-10).map((m) => ({ role: m.role, content: m.text }));
      const r = await apiFetch("/api/chat-v2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
        signal: ctrl.signal,
      });
      if (!r.ok || !r.body) {
        const t = await r.text();
        setError(`HTTP ${r.status}: ${t.slice(0, 200)}`);
        setStreaming(false);
        return;
      }
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const events = buf.split("\n\n");
        buf = events.pop() ?? "";
        for (const ev of events) {
          const line = ev.split("\n").find((l) => l.startsWith("data:"))?.slice(5).trim();
          if (!line) continue;
          try {
            const payload = JSON.parse(line) as { type: string; delta?: string; provider?: string; model?: string; source?: string; message?: string };
            if (payload.type === "model") setActiveModel({ provider: payload.provider ?? "", model: payload.model ?? "", source: payload.source ?? "" });
            if (payload.type === "text" && payload.delta) {
              setMessages((m) => m.map((x) => x.id === aiMsgId ? { ...x, text: x.text + payload.delta } : x));
            }
            if (payload.type === "done") {
              setMessages((m) => m.map((x) => x.id === aiMsgId ? { ...x, provider: activeModel?.provider, model: activeModel?.model } : x));
            }
            if (payload.type === "error") setError(payload.message ?? "stream error");
          } catch (e) {
            logError("chat-client/parseFrame", e, { frame: line.slice(0, 80) });
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    void send(input);
  }
  function stop() { abortRef.current?.abort(); setStreaming(false); }

  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>动态模型</Badge>
          {activeModel ? (
            <Badge variant="outline">{activeModel.provider} · {activeModel.model} · {activeModel.source}</Badge>
          ) : (
            <Badge variant="outline">等待首次消息</Badge>
          )}
          {activeModel?.source === "env" && <Badge variant="secondary">env</Badge>}
          {activeModel?.source === "db" && <Badge variant="secondary">db</Badge>}
        </div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3"><Bot className="h-8 w-8"/>OPC Chat Agent</h1>
        <p className="text-muted-foreground mt-2">
          对话式发现 OPC 内容。底层由 <code className="bg-muted px-1 rounded">/api/chat-v2</code> 提供真正的 SSE 流式（支持 OpenAI / Anthropic / DeepSeek / MiniMax / 自定义）。
        </p>
        <p className="text-xs text-muted-foreground mt-1">Thread: <code className="font-mono">{threadId}</code></p>
      </div>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="text-base">试试问</CardTitle>
          <CardDescription>点击下面的提示词快速开始</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <Button key={s} size="sm" variant="outline" disabled={streaming} onClick={() => void send(s)}>{s}</Button>
          ))}
        </CardContent>
      </Card>

      <div className="space-y-4 mb-4 min-h-[300px]">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary/20 to-violet-500/20 flex items-center justify-center mb-4">
              <Bot className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">开始与 OPC Chat Agent 对话</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              基于 OPC Group 真实数据的智能问答 · 支持 6+ 模型路由 · SSE 流式响应
            </p>
          </div>
        ) : messages.map((m) => (
          <ChatMessage
            key={m.id}
            role={m.role}
            text={m.text}
            model={m.model}
            provider={m.provider}
            streaming={streaming && messages[messages.length - 1]?.id === m.id && m.role === "assistant"}
          />
        ))}
      </div>

      {error && (
        <div className="mb-3 p-3 rounded border border-amber-500/40 bg-amber-500/10 text-sm text-amber-700 dark:text-amber-300 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0"/><span>{error}</span>
        </div>
      )}

      <ChatInput
        value={input}
        onChange={setInput}
        onSubmit={onSubmit}
        onStop={stop}
        streaming={streaming}
      />
    </div>
  );
}
