/**
 * HomePage "Agent live 代码示例" — 展示 agents/POST /api/register 调用模板，
 * 含 LIVE 状态徽标。
 */
import { Sparkles, Bot } from "lucide-react";

const SAMPLE_CODE = `// 让 AI Agent 帮你提交社区/产品
fetch("https://opc.group/api/agents/manifest.json").then(r => r.json())
  .then(m => m.modules.forEach(mod => console.log("module:", mod)))

// 提交候选到 review_queue
fetch("https://opc.group/api/register", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    target_type: "community",
    name: "杭州新空间",
    city: "杭州",
    url: "https://..."
  })
})`;

export function AgentLiveDemo() {
  return (
    <div className="rounded-xl border bg-card p-5 sm:p-6 relative overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <span>AI Agent 接入</span>
        </h3>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-xs font-medium border border-emerald-500/30">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
          </span>
          LIVE
        </span>
      </div>
      <pre className="rounded-lg bg-zinc-950 text-zinc-100 p-4 text-xs leading-relaxed overflow-x-auto font-mono">
        <code>{SAMPLE_CODE}</code>
      </pre>
      <p className="mt-3 text-xs text-muted-foreground flex items-center gap-1.5">
        <Sparkles className="h-3 w-3" />
        Agent 自动评估 + 人工审核 · 24/7 响应
      </p>
    </div>
  );
}
