"use client";

import { AgentTimelineChart, type AgentTimelinePoint } from "@/components/charts/agent-timeline-chart";

export function RunsTimelineClient({ data }: { data: AgentTimelinePoint[] }) {
  if (data.length === 0) return null;
  return <AgentTimelineChart data={data} />;
}
