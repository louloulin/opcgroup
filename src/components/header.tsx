"use client";

import { motion, AnimatePresence } from "framer-motion";
import { UserNav } from "@/components/user-nav";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import {
  Sun,
  Moon,
  Menu,
  Search,
  Sparkles,
  Bot,
  Building2,
  Rocket,
  Radar,
  Newspaper,
  Calendar,
  MapPin,
  MessageSquare,
  Wrench,
  Users,
  Briefcase,
  Plus,
  ChevronDown,
  X,
  BarChart3,
  Info,
} from "lucide-react";

/* -----------------------------------------------------------------
 * Mega-menu architecture. Inspired by GitHub, 36Kr, 虎嗅.
 * 4 primary categories on the left of the bar.
 * Each category expands a full-width mega panel below the bar
 * with grouped sub-links + featured promo.
 * Right side: search + theme + user nav.
 * ----------------------------------------------------------------- */

type NavChild = {
  href: string;
  label: string;
  desc?: string;
  icon: React.ComponentType<{ className?: string }>;
};

type NavGroup = {
  title: string;
  children: NavChild[];
};

type NavCategory = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string; // 主分类点击默认跳转
  groups: NavGroup[];
  featured?: { title: string; desc: string; cta: string; href: string };
};

const categories: NavCategory[] = [
  {
    id: "community",
    label: "社区",
    icon: Building2,
    href: "/communities",
    groups: [
      {
        title: "主入口",
        children: [
          { href: "/communities", label: "社区目录", desc: "66+ OPC 社区", icon: Building2 },
          { href: "/community", label: "笔记流", desc: "灵感 / 案例 / 推荐", icon: Sparkles },
          { href: "/community/jobs", label: "协作悬赏", desc: "接单 / 发需求", icon: Briefcase },
        ],
      },
      {
        title: "区域",
        children: [
          { href: "/local", label: "同城", desc: "本地创业者", icon: MapPin },
          { href: "/events", label: "赛事", desc: "线下聚会", icon: Calendar },
        ],
      },
    ],
    featured: { title: "66+ OPC 社区", desc: "全国 OPC 创业社区 · 城市/行业/认证齐全", cta: "浏览社区", href: "/communities" },
  },
  {
    id: "plaza",
    label: "广场",
    icon: Rocket,
    href: "/plaza",
    groups: [
      {
        title: "内容",
        children: [
          { href: "/plaza", label: "创业者广场", desc: "120+ 款产品", icon: Rocket },
          { href: "/tools", label: "工具集", desc: "OPC 工具大全", icon: Wrench },
          { href: "/venues", label: "场地", desc: "联合办公 / 活动空间", icon: MapPin },
        ],
      },
    ],
    featured: { title: "120+ 款产品", desc: "AI Agent 与一人公司产品聚合", cta: "逛广场", href: "/plaza" },
  },
  {
    id: "intel",
    label: "资讯",
    icon: Newspaper,
    href: "/news",
    groups: [
      {
        title: "内容",
        children: [
          { href: "/news", label: "资讯", desc: "行业新闻", icon: Newspaper },
          { href: "/radar", label: "OPC 雷达", desc: "每周行业周报", icon: Radar },
        ],
      },
      {
        title: "数据",
        children: [
          { href: "/data", label: "数据看板", desc: "可视化行业数据", icon: BarChart3 },
        ],
      },
    ],
    featured: { title: "274 篇最新资讯", desc: "AI Agent 实时发现 + 人工审核", cta: "看资讯", href: "/news" },
  },
  {
    id: "ai",
    label: "AI",
    icon: Bot,
    href: "/chat",
    groups: [
      {
        title: "对话与接入",
        children: [
          { href: "/chat", label: "AI 助手", desc: "智能对话 × 数据发现", icon: MessageSquare },
          { href: "/agents", label: "Agents", desc: "浏览 14 个 AI Agent", icon: Bot },
          { href: "/models", label: "模型广场", desc: "18+ AI 模型对比", icon: Sparkles },
        ],
      },
      {
        title: "开发者",
        children: [
          { href: "/agents/manifest.json", label: "manifest.json", desc: "Agent 接入协议", icon: Sparkles },
          { href: "/agents/skill.md", label: "skill.md", desc: "Agent 技能规范", icon: Sparkles },
        ],
      },
    ],
    featured: { title: "AI Agent + 人工审核", desc: "让 AI 帮你发现 / 整理 / 提交内容", cta: "打开 AI 助手", href: "/chat" },
  },
];

const utilityLinks = [
  { href: "/dashboard", label: "我的", icon: Users },
  { href: "/settings", label: "设置", icon: Wrench },
  { href: "/about", label: "关于", icon: Info },
];

export function Header() {
  const pathname = usePathname();
  const [openId, setOpenId] = useState<string | null>(null);
  const [openMobile, setOpenMobile] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const { setTheme, theme } = useTheme();

  function isCategoryActive(cat: NavCategory) {
    if (!pathname) return false;
    if (cat.href && pathname === cat.href) return true;
    return cat.groups.some((g) => g.children.some((c) => pathname === c.href || pathname?.startsWith(c.href + "/")));
  }

  return (
    <motion.header
      initial={{ y: -12, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md"
      onMouseLeave={() => setOpenId(null)}
    >
      <div className="container mx-auto flex h-16 items-center gap-4 px-4">
        {/* Logo */}
        <Link href="/" className="mr-2 flex items-center gap-2 font-bold shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm">
            OG
          </div>
          <span className="hidden sm:inline">OPC Group</span>
        </Link>

        {/* Desktop primary nav: 4 mega-menu items */}
        <nav className="hidden md:flex flex-1 items-center gap-1">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const active = isCategoryActive(cat);
            return (
              <div
                key={cat.id}
                className="relative"
                onMouseEnter={() => setOpenId(cat.id)}
              >
                <Link
                  href={cat.href ?? "#"}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{cat.label}</span>
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Right utilities */}
        <div className="ml-auto flex items-center gap-1">
          {/* Search button (collapses inline on lg) */}
          <Button
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex"
            onClick={() => setOpenSearch((v) => !v)}
            aria-label="搜索"
          >
            <Search className="h-4 w-4" />
          </Button>

          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="主题"
          >
            <Sun className="h-4 w-4 dark:hidden" />
            <Moon className="h-4 w-4 hidden dark:inline" />
          </Button>

          {/* User nav (login / avatar / 我的 menu) */}
          <UserNav />

          {/* Mobile menu trigger */}
          <Sheet open={openMobile} onOpenChange={setOpenMobile}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 p-0">
              <MobileMenu onClose={() => setOpenMobile(false)} />
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Search bar slide-down (lg only) */}
      <AnimatePresence>
        {openSearch && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t bg-background/95 backdrop-blur"
          >
            <div className="container mx-auto px-4 py-3 flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <Input
                autoFocus
                placeholder="搜索 社区 / 产品 / 资讯 / Agent..."
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    window.location.href = `/search?q=${encodeURIComponent((e.target as HTMLInputElement).value)}`;
                  }
                }}
              />
              <Button variant="ghost" size="icon" onClick={() => setOpenSearch(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mega-menu panel */}
      <AnimatePresence>
        {openId && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="hidden md:block overflow-hidden absolute left-0 right-0 top-full border-b bg-background/95 backdrop-blur"
            onMouseEnter={() => setOpenId(openId)}
            onMouseLeave={() => setOpenId(null)}
          >
            <MegaPanel category={categories.find((c) => c.id === openId)!} onClose={() => setOpenId(null)} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

/* ---------------- Mega Panel ---------------- */
function MegaPanel({ category, onClose }: { category: NavCategory; onClose: () => void }) {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid grid-cols-12 gap-6">
        {category.groups.map((g) => (
          <div key={g.title} className="col-span-12 md:col-span-3">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              {g.title}
            </div>
            <div className="space-y-1">
              {g.children.map((c) => {
                const Icon = c.icon;
                return (
                  <Link
                    key={c.href}
                    href={c.href}
                    onClick={onClose}
                    className="group flex items-start gap-3 p-2 -mx-2 rounded-lg hover:bg-muted transition-colors"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted text-foreground shrink-0 group-hover:bg-primary/10 group-hover:text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium leading-tight group-hover:text-primary">
                        {c.label}
                      </div>
                      {c.desc && (
                        <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {c.desc}
                        </div>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        {category.featured && (
          <div className="col-span-12 md:col-span-3">
            <div className="rounded-xl border bg-gradient-to-br from-primary/5 to-cyan-500/5 p-4 h-full flex flex-col">
              <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-2">
                热门
              </div>
              <div className="text-base font-semibold mb-1">
                {category.featured.title}
              </div>
              <div className="text-xs text-muted-foreground mb-3 flex-1">
                {category.featured.desc}
              </div>
              <Link
                href={category.featured.href}
                onClick={onClose}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium px-3 py-2 hover:opacity-90 transition-opacity"
              >
                {category.featured.cta} →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Mobile Menu ---------------- */
function MobileMenu({ onClose }: { onClose: () => void }) {
  const [openSection, setOpenSection] = useState<string | null>(null);
  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="px-4 py-3 border-b flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold" onClick={onClose}>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm">
            OG
          </div>
          <span>OPC Group</span>
        </Link>
      </div>
      <div className="px-2 py-2">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isOpen = openSection === cat.id;
          return (
            <div key={cat.id} className="border-b last:border-0">
              <button
                onClick={() => {
                  if (isOpen) {
                    onClose();
                    window.location.href = cat.href ?? "#";
                  } else {
                    setOpenSection(cat.id);
                  }
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-3 text-sm font-medium hover:bg-muted rounded-md"
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  {cat.label}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="pb-2 pl-9 space-y-0.5">
                  {cat.groups.flatMap((g) => g.children).map((c) => {
                    const Ci = c.icon;
                    return (
                      <Link
                        key={c.href}
                        href={c.href}
                        onClick={onClose}
                        className="flex items-center gap-2 px-2 py-2 text-sm text-muted-foreground hover:text-foreground rounded-md"
                      >
                        <Ci className="h-3.5 w-3.5" />
                        {c.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        <div className="mt-4 pt-2 border-t">
          {utilityLinks.map((u) => {
            const Ui = u.icon;
            return (
              <Link
                key={u.href}
                href={u.href}
                onClick={onClose}
                className="flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted rounded-md"
              >
                <Ui className="h-4 w-4 text-muted-foreground" />
                {u.label}
              </Link>
            );
          })}
        </div>
        <div className="mt-4 px-2">
          {/* audit 3.6 — /community/jobs/new route does not exist yet; disable
              rather than 404 to preserve trust signal. */}
          <Button
            type="button"
            className="w-full"
            disabled
            title="发布悬赏即将开放"
          >
            <Plus className="h-4 w-4 mr-1" />
            发布悬赏（即将开放）
          </Button>
        </div>
      </div>
    </div>
  );
}
