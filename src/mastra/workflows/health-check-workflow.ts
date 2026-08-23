/**
 * Health check workflow: scan data_sources for stuck/failing and mark them.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Triggers: hourly cron.
 */
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";

const STUCK_HOURS = 6;

const healthStep = createStep({
  id: "scan-health",
  description: "扫描 stuck (running > 6h) / failing (10 errors in 7d) 数据源",
  inputSchema: z.object({}).optional(),
  outputSchema: z.object({
    stuckSources: z.array(z.string()),
    failingSources: z.array(z.string()),
    autoDisabled: z.array(z.string()),
  }),
  execute: async () => {
    const admin = getAdminClient();
    if (!admin) return { stuckSources: [], failingSources: [], autoDisabled: [] };

    const cutoff = new Date(Date.now() - STUCK_HOURS * 3600 * 1000).toISOString();

    // 1) running too long
    const { data: stuck } = await admin
      .from("data_sources")
      .select("id")
      .eq("last_run_status", "running")
      .lt("last_run_at", cutoff);
    const stuckIds = ((stuck ?? []) as Array<{ id: string }>).map((s) => s.id);

    // 2) failing too often — pull from agent_memory
    const since7d = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const { data: mems } = await admin
      .from("agent_memory" as never)
      .select("source_id, result_kind")
      .in("result_kind", ["empty", "timeout"])
      .gte("learned_at", since7d);
    const failures = new Map<string, number>();
    for (const m of (mems ?? []) as Array<{ source_id: string; result_kind: string }>) {
      const k = m.source_id as string;
      failures.set(k, (failures.get(k) ?? 0) + 1);
    }
    const failingIds = Array.from(failures.entries())
      .filter(([, n]) => n >= 10)
      .map(([k]) => k);

    // 3) auto-disable
    const autoDisabled: string[] = [];
    for (const id of failingIds) {
      await admin
        .from("data_sources")
        .update({ enabled: false } as never)
        .eq("id", id);
      autoDisabled.push(id);
    }

    return {
      stuckSources: stuckIds,
      failingSources: failingIds,
      autoDisabled,
    };
  },
});

export const healthCheckWorkflow = createWorkflow({
  id: "opc-health-check-workflow",
  description: "扫描并标记 stuck/failing 数据源；>=10 failures/7d 自动禁用",
  inputSchema: z.object({}).optional(),
  outputSchema: z.object({
    stuckSources: z.array(z.string()),
    failingSources: z.array(z.string()),
    autoDisabled: z.array(z.string()),
  }),
}).then(healthStep);

healthCheckWorkflow.commit();
