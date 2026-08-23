/**
 * MCP server — exposes OPC content + admin operations to external agents
 * (Claude Desktop, Cursor, custom LLM agents, etc.) over SSE / streamable-HTTP.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Tools exposed:
 *   - list_sources           列出 data_sources
 *   - list_recent_items      列出最近 published items
 *   - get_agent_run          查询 agent_runs 详情
 *   - search_items           简单 ILIKE 搜索 (placeholder, 真实用 vector-query)
 *   - get_agent_memory       查询 agent_memory 自学习日志
 */
import { MCPServer } from "@mastra/mcp";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";
import { likePattern } from "@/lib/supabase/escape";

type ToolInput<T> = { context: T };

const server = new MCPServer({
  name: "opc-group-mcp",
  version: "0.1.0",
  tools: {
    list_sources: {
      description: "列出所有 data_sources（可按 kind 过滤）",
      inputSchema: z.object({ kind: z.string().optional(), enabled_only: z.boolean().optional() }),
      execute: async ({ context }: ToolInput<{ kind?: string; enabled_only?: boolean }>) => {
        const admin = getAdminClient();
        if (!admin) return { sources: [] };
        let q = admin.from("data_sources").select("id, name, kind, target_type, enabled, last_run_status, last_run_at, last_error").order("created_at", { ascending: false }).limit(200);
        if (context.kind) q = q.eq("kind", context.kind);
        if (context.enabled_only) q = q.eq("enabled", true);
        const { data } = await q;
        return { sources: data ?? [] };
      },
    },
    list_recent_items: {
      description: "列出最近 published items（按 published_at desc）",
      inputSchema: z.object({ target_type: z.string().optional(), limit: z.number().int().min(1).max(100).default(20) }),
      execute: async ({ context }: ToolInput<{ target_type?: string; limit: number }>) => {
        const admin = getAdminClient();
        if (!admin) return { items: [] };
        let q = admin.from("extracted_items").select("id, title, summary, url, image, target_type, published_at").order("published_at", { ascending: false }).limit(context.limit);
        if (context.target_type) q = q.eq("target_type", context.target_type);
        const { data } = await q;
        return { items: data ?? [] };
      },
    },
    get_agent_run: {
      description: "查询单条 agent_run 详情",
      inputSchema: z.object({ runId: z.string().uuid() }),
      execute: async ({ context }: ToolInput<{ runId: string }>) => {
        const admin = getAdminClient();
        if (!admin) return { run: null };
        const { data } = await admin.from("agent_runs").select("*").eq("id", context.runId).maybeSingle();
        return { run: data ?? null };
      },
    },
    search_items: {
      description: "ILIKE 简易搜索 (placeholder, 真实查询用 opc-vector-query)",
      inputSchema: z.object({ q: z.string().min(1).max(200), limit: z.number().int().min(1).max(50).default(10) }),
      execute: async ({ context }: ToolInput<{ q: string; limit: number }>) => {
        const admin = getAdminClient();
        if (!admin) return { items: [] };
        const pattern = likePattern(context.q, "contains");
        const { data } = await admin
          .from("extracted_items")
          .select("id, title, summary, url, target_type")
          .or(`title.ilike.${pattern},summary.ilike.${pattern}`)
          .limit(context.limit);
        return { items: data ?? [] };
      },
    },
    get_agent_memory: {
      description: "查询 agent_memory 自学习日志（最近 N 条）",
      inputSchema: z.object({ source_id: z.string().uuid().optional(), limit: z.number().int().min(1).max(100).default(20) }),
      execute: async ({ context }: ToolInput<{ source_id?: string; limit: number }>) => {
        const admin = getAdminClient();
        if (!admin) return { memory: [] };
        let q = admin.from("agent_memory" as never).select("*").order("learned_at", { ascending: false }).limit(context.limit);
        if (context.source_id) q = q.eq("source_id", context.source_id);
        const { data } = await q;
        return { memory: data ?? [] };
      },
    },
  },
});

export default server;
