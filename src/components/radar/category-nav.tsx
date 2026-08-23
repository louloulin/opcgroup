"use client";

import { cn } from "@/lib/utils";
import { ScrollText, Building2, Calendar, Lightbulb, MessageSquare, Rss } from "lucide-react";

const categories = [
  { id: "all", label: "全部", icon: ScrollText, color: "text-primary" },
  { id: "POLICY", label: "政策动向", icon: Building2, color: "text-amber-500" },
  { id: "COMMUNITY", label: "社区动态", icon: MessageSquare, color: "text-emerald-500" },
  { id: "EVENT", label: "活动赛事", icon: Calendar, color: "text-blue-500" },
  { id: "CASE", label: "实战案例", icon: Lightbulb, color: "text-violet-500" },
  { id: "OPINION", label: "新锐观点", icon: ScrollText, color: "text-rose-500" },
];

interface CategoryNavProps {
  active?: string;
  onSelect?: (id: string) => void;
}

export function CategoryNav({ active = "all", onSelect }: CategoryNavProps) {
  return (
    <nav className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground mb-2 px-2">分类归档</p>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect?.(cat.id)}
          className={cn(
            "flex items-center gap-2 w-full px-3 py-2 text-sm rounded-md transition-colors text-left",
            active === cat.id
              ? "bg-primary/10 text-primary font-medium"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <cat.icon className={cn("h-4 w-4", cat.color)} />
          {cat.label}
        </button>
      ))}
      <div className="pt-3 mt-3 border-t">
        <a href="/api/radar/rss" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground rounded-md transition-colors">
          <Rss className="h-4 w-4 text-orange-500" />RSS 订阅
        </a>
      </div>
    </nav>
  );
}
