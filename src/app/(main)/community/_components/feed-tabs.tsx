"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { useSearchParams } from "next/navigation";

const TABS = [
  { key: "all", label: "全部" },
  { key: "recommend", label: "推荐" },
  { key: "following", label: "关注", requireAuth: true },
  { key: "local", label: "同城", requireAuth: true },
  { key: "hot", label: "热门" },
];

export function FeedTabs() {
  const searchParams = useSearchParams();
  const topic = searchParams?.get("topic");
  const active = searchParams?.get("tab") ?? "all";

  return (
    <div className="flex flex-wrap items-center gap-2 border-b pb-3">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.key === "all" && !topic ? "/community" : `/community?tab=${t.key}${topic ? `&topic=${topic}` : ""}`}
          className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
            active === t.key
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          }`}
        >
          {t.label}
        </Link>
      ))}
      {topic && (
        <Badge variant="secondary" className="ml-auto">
          话题：#{topic} ✕
        </Badge>
      )}
    </div>
  );
}
