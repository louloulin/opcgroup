/**
 * Weekly Radar workflow: aggregate the week's top items into a `radar_issues` row.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 */
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";

const RadarOutputSchema = z.object({
  issueNumber: z.number(),
  itemCount: z.number(),
});

const buildRadarStep = createStep({
  id: "build-radar",
  description: "聚合本周 review_queue 已发布 → 写入 radar_issues",
  inputSchema: z.object({}).optional(),
  outputSchema: RadarOutputSchema,
  execute: async () => {
    const admin = getAdminClient();
    if (!admin) return { issueNumber: 0, itemCount: 0 };

    const since7d = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

    const { data: items } = await admin
      .from("extracted_items")
      .select("id, title, summary, url, image, target_type, published_at")
      .eq("status", "published")
      .gte("published_at", since7d)
      .order("published_at", { ascending: false })
      .limit(20);

    if (!items || items.length === 0) return { issueNumber: 0, itemCount: 0 };

    // Determine next issue number
    const { data: last } = await admin
      .from("radar_issues")
      .select("issue")
      .order("issue", { ascending: false })
      .limit(1);
    const nextIssue = ((last?.[0]?.issue as number | undefined) ?? 0) + 1;

    const top = items.slice(0, 10);
    const summary = top
      .map((it, i) => `${i + 1}. ${it.title}`)
      .join("\n");

    await admin.from("radar_issues").insert({
      issue: nextIssue,
      title: `OPC Radar · 第 ${nextIssue} 期`,
      date: new Date().toISOString().slice(0, 10),
    } as never);

    return { issueNumber: nextIssue, itemCount: top.length };
  },
});

export const weeklyRadarWorkflow = createWorkflow({
  id: "opc-weekly-radar-workflow",
  description: "聚合本周热门条目 → 写入 radar_issues",
  inputSchema: z.object({}).optional(),
  outputSchema: RadarOutputSchema,
}).then(buildRadarStep);

weeklyRadarWorkflow.commit();
