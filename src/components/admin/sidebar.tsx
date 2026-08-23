"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  ListChecks,
  Database,
  Building2,
  Rocket,
  Newspaper,
  Radar,
  Calendar,
  Wrench,
  MapPin,
  ScrollText,
  Settings,
  Users,
  Cpu,
  Layers,
  Activity,
  Bot,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type SidebarItem = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  adminOnly?: boolean;
};

export type SidebarSection = {
  key: string;
  label: string;
  items: SidebarItem[];
};

const ICONS = {
  LayoutDashboard, ListChecks, Database, Building2, Rocket, Newspaper,
  Radar, Calendar, Wrench, MapPin, ScrollText, Settings, Users, Cpu,
  Layers, Activity, Bot,
} as const;

const STORAGE_PREFIX = "admin-sidebar-collapsed-";

interface AdminSidebarProps {
  sections: SidebarSection[];
  role: string;
  pendingReview: number;
}

export function AdminSidebar({ sections, role, pendingReview }: AdminSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [mounted, setMounted] = useState(false);

  // Hydrate collapsed state from localStorage
  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const s of sections) {
      const v = localStorage.getItem(STORAGE_PREFIX + s.key);
      next[s.key] = v === "true";
    }
    setCollapsed(next);
    setMounted(true);
  }, [sections]);

  const toggle = (key: string) => {
    const next = !collapsed[key];
    setCollapsed((c) => ({ ...c, [key]: next }));
    try { localStorage.setItem(STORAGE_PREFIX + key, String(next)); } catch {}
  };

  return (
    <aside className="w-64 shrink-0 border-r bg-card hidden md:flex flex-col">
      <div className="h-16 border-b flex items-center px-4 gap-2">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">OG</div>
          <span className="font-bold">Admin</span>
        </Link>
        <ShieldCheck className="h-4 w-4 text-muted-foreground ml-auto" />
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-2">
        {sections.map((section) => {
          const items = section.items.filter((it) => !it.adminOnly || role === "admin");
          if (items.length === 0) return null;
          const isCollapsed = mounted ? collapsed[section.key] : false;
          return (
            <div key={section.key}>
              <button
                type="button"
                onClick={() => toggle(section.key)}
                className="w-full flex items-center gap-1 px-2 py-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition"
                aria-expanded={!isCollapsed}
                aria-controls={`section-${section.key}`}
              >
                {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                <span>{section.label}</span>
              </button>
              {!isCollapsed && (
                <div id={`section-${section.key}`} className="space-y-1">
                  {items.map((it) => {
                    const Icon = ICONS[it.icon];
                    const active = pathname === it.href;
                    const isReviewQueue = it.href === "/admin/review";
                    return (
                      <Link
                        key={it.href}
                        href={it.href}
                        className={
                          "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition " +
                          (active
                            ? "bg-accent text-accent-foreground font-medium"
                            : "hover:bg-accent hover:text-accent-foreground")
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1 truncate">{it.label}</span>
                        {isReviewQueue && pendingReview > 0 && (
                          <Badge variant="default" className="text-[10px] py-0 px-1.5">
                            {pendingReview}
                          </Badge>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
