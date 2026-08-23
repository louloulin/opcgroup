"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Briefcase, ShoppingBag, ArrowRight } from "lucide-react";

export type JobItem = {
  kind: "service" | "demand";
  title: string;
  description: string;
  tags: string[];
};

export function JobsTabs({ items }: { items: JobItem[] }) {
  const [tab, setTab] = useState<"all" | "service" | "demand">("all");
  const filtered = tab === "all" ? items : items.filter((j) => j.kind === tab);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <TabButton active={tab === "all"} onClick={() => setTab("all")}>
          全部 · {items.length}
        </TabButton>
        <TabButton active={tab === "service"} onClick={() => setTab("service")} icon={<ShoppingBag className="h-3 w-3" />}>
          服务 · {items.filter((i) => i.kind === "service").length}
        </TabButton>
        <TabButton active={tab === "demand"} onClick={() => setTab("demand")} icon={<Briefcase className="h-3 w-3" />}>
          需求 · {items.filter((i) => i.kind === "demand").length}
        </TabButton>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-muted/30 p-10 text-center">
          <p className="text-muted-foreground">暂无{getTabLabel(tab)}</p>
          <p className="text-xs text-muted-foreground mt-1">社区激励引导：成为第一个发布的人</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item, i) => (
            <Link
              key={i}
              href="/marketplace/new"
              className="group block"
            >
              <Card className="h-full hover:shadow-lg transition-all hover:border-primary/30">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between mb-1">
                    <Badge variant={item.kind === "service" ? "default" : "secondary"}>
                      {item.kind === "service" ? "服务" : "需求"}
                    </Badge>
                  </div>
                  <CardTitle className="text-base group-hover:text-primary transition-colors line-clamp-2">
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground line-clamp-3 mb-3 min-h-[3rem]">
                    {item.description}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {item.tags.slice(0, 3).map((t) => (
                      <Badge key={t} variant="outline" className="text-[10px] h-5 px-1.5">
                        #{t}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
        active
          ? "bg-primary text-primary-foreground"
          : "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function getTabLabel(tab: "all" | "service" | "demand"): string {
  switch (tab) {
    case "all": return "悬赏";
    case "service": return "服务";
    case "demand": return "需求";
  }
}
