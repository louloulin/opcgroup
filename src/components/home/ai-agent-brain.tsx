"use client";

import { Bot, Database, ShieldCheck, Radar, Sparkles, Network, FileText, MessageSquare } from "lucide-react";

/**
 * AI Agent Brain — visualizes the OPC Group AI orchestration.
 *
 * Center: AI Orchestrator with pulsing rings
 * Surrounding nodes: 4 specialized agents (Crawler, Curator, Chat, Radar)
 * Connections: animated dotted lines showing data flow
 *
 * Pure CSS animations — zero JS after mount.
 */
export function AiAgentBrain() {
  return (
    <div className="rounded-2xl border bg-card p-6 sm:p-8 relative overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-primary/5 via-transparent to-cyan-500/5" />

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Network className="h-5 w-5 text-primary" />
          <h3 className="text-base font-semibold">AI Agent 大脑</h3>
        </div>
        <span className="text-xs text-muted-foreground">实时协同</span>
      </div>

      <div className="relative aspect-square max-w-md mx-auto">
        {/* Connection lines (radial) */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 400">
          <defs>
            <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
              <stop offset="50%" stopColor="currentColor" stopOpacity="0.5" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Animated dotted lines from center to each node */}
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <g key={angle} className="text-primary">
              <line
                x1="200"
                y1="200"
                x2={200 + 150 * Math.cos((angle * Math.PI) / 180)}
                y2={200 + 150 * Math.sin((angle * Math.PI) / 180)}
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 4"
                opacity="0.4"
                className="animate-pulse"
              />
            </g>
          ))}
        </svg>

        {/* Center: AI Orchestrator */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
          <div className="relative">
            {/* Pulsing rings */}
            <div className="absolute inset-0 -m-6">
              <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" style={{ animationDuration: "2s" }} />
            </div>
            <div className="absolute inset-0 -m-3">
              <div className="absolute inset-0 rounded-full bg-primary/30 animate-pulse" />
            </div>
            {/* Core */}
            <div className="relative h-20 w-20 rounded-full bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center shadow-lg shadow-primary/30">
              <Bot className="h-9 w-9 text-white" />
            </div>
            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium text-primary">
              AI 编排器
            </div>
          </div>
        </div>

        {/* Surrounding: 4 specialized agents */}
        <AgentNode
          icon={Database}
          label="爬虫 Agent"
          sublabel="数据发现"
          color="text-cyan-500 bg-cyan-500/10 border-cyan-500/30"
          className="absolute top-2 left-1/2 -translate-x-1/2"
        />
        <AgentNode
          icon={ShieldCheck}
          label="审核 Agent"
          sublabel="质量校验"
          color="text-emerald-500 bg-emerald-500/10 border-emerald-500/30"
          className="absolute top-1/2 -translate-y-1/2 right-2"
        />
        <AgentNode
          icon={MessageSquare}
          label="对话 Agent"
          sublabel="智能问答"
          color="text-violet-500 bg-violet-500/10 border-violet-500/30"
          className="absolute bottom-2 left-1/2 -translate-x-1/2"
        />
        <AgentNode
          icon={Radar}
          label="雷达 Agent"
          sublabel="趋势分析"
          color="text-amber-500 bg-amber-500/10 border-amber-500/30"
          className="absolute top-1/2 -translate-y-1/2 left-2"
        />
      </div>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <CapabilityCard icon={Database} label="数据爬取" value="实时" hint="多源并行" />
        <CapabilityCard icon={Sparkles} label="自动排版" value="≥0.7" hint="高质量发布" />
        <CapabilityCard icon={FileText} label="多模型路由" value="6+" hint="OpenAI/Claude/DeepSeek" />
        <CapabilityCard icon={Network} label="A2A 协议" value="兼容" hint="Agent Card JSON" />
      </div>
    </div>
  );
}

function AgentNode({
  icon: Icon,
  label,
  sublabel,
  color,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  sublabel: string;
  color: string;
  className?: string;
}) {
  return (
    <div className={`${className} group`}>
      <div className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl border ${color} backdrop-blur-sm hover:scale-105 transition-transform`}>
        <Icon className="h-5 w-5" />
        <div className="text-xs font-medium whitespace-nowrap">{label}</div>
        <div className="text-[10px] opacity-70 whitespace-nowrap">{sublabel}</div>
      </div>
    </div>
  );
}

function CapabilityCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-lg border bg-background/50 p-2.5 hover:bg-muted/30 transition-colors">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className="h-3.5 w-3.5 text-primary" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <div className="text-base font-bold tabular-nums">{value}</div>
      <div className="text-[10px] text-muted-foreground">{hint}</div>
    </div>
  );
}
