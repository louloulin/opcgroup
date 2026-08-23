"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Send, ShoppingBag, Users, HelpCircle, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const actions = [
  { label: "发布需求", icon: Send, href: "/plaza?action=demand", color: "text-emerald-500" },
  { label: "发布产品", icon: ShoppingBag, href: "/plaza?action=product", color: "text-fuchsia-500" },
  { label: "加入社群", icon: Users, href: "/communities", color: "text-sky-500" },
  { label: "帮助", icon: HelpCircle, href: "/chat", color: "text-amber-500" },
];

export function FloatingActionBar() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
      {/* Sub-action buttons */}
      {open && (
        <div className="flex flex-col gap-2 mb-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          {actions.map((a) => {
            const Icon = a.icon;
            return (
              <Link key={a.label} href={a.href}>
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-full shadow-lg border bg-card hover:bg-muted gap-2 px-4"
                >
                  <Icon className={cn("h-4 w-4", a.color)} />
                  <span className="text-sm">{a.label}</span>
                </Button>
              </Link>
            );
          })}
        </div>
      )}

      {/* Main FAB */}
      <Button
        size="lg"
        className={cn(
          "rounded-full w-14 h-14 shadow-xl transition-all duration-300",
          open ? "rotate-45 bg-muted-foreground hover:bg-muted-foreground/80" : "bg-primary hover:bg-primary/90 shadow-primary/25"
        )}
        onClick={() => setOpen(!open)}
        aria-label={open ? "关闭" : "开始连接"}
      >
        {open ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
      </Button>
    </div>
  );
}
