import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogOut } from "lucide-react";
import { AdminSidebar, type SidebarSection } from "@/components/admin/sidebar";

export const dynamic = "force-static";

const NAV: SidebarSection[] = [
  { key: "ops", label: "概览", items: [
    { href: "/admin", label: "仪表盘", icon: "LayoutDashboard" },
  ]},
  { key: "review", label: "审核流", items: [
    { href: "/admin/review", label: "审核队列", icon: "ListChecks" },
    { href: "/admin/audit", label: "审计日志", icon: "ScrollText" },
  ]},
  { key: "content", label: "内容", items: [
    { href: "/admin/communities", label: "社区", icon: "Building2" },
    { href: "/admin/content", label: "内容管理", icon: "Database" },
    { href: "/admin/products", label: "广场 · 产品", icon: "Rocket" },
    { href: "/admin/news", label: "资讯", icon: "Newspaper" },
    { href: "/admin/radar", label: "雷达", icon: "Radar" },
    { href: "/admin/events", label: "赛事", icon: "Calendar" },
    { href: "/admin/tools", label: "工具", icon: "Wrench" },
    { href: "/admin/venues", label: "场地", icon: "MapPin" },
  ]},
  { key: "agents", label: "AI Agent", items: [
    { href: "/admin/agent", label: "Agent 自学习", icon: "Bot" },
    { href: "/admin/sources", label: "数据源", icon: "Database" },
    { href: "/admin/runs", label: "运行记录", icon: "Activity" },
    { href: "/admin/models", label: "AI 模型", icon: "Cpu", adminOnly: true },
  ]},
  { key: "system", label: "系统", items: [
    { href: "/admin/architecture", label: "架构总览", icon: "Layers" },
    { href: "/admin/users", label: "管理员", icon: "Users", adminOnly: true },
    { href: "/admin/settings", label: "设置", icon: "Settings", adminOnly: true },
  ]},
];

async function loadPendingReview(): Promise<number> {
  const admin = getAdminClient();
  if (!admin) return 0;
  const { count } = await admin.from("review_queue").select("*", { count: "exact", head: true }).eq("status", "pending");
  return count ?? 0;
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");

  const roleLabel = user.role === "admin" ? "超级管理员" : user.role === "editor" ? "编辑" : "访客";
  const roleColor = user.role === "admin" ? "default" : "secondary";

  const pendingReview = await loadPendingReview();

  return (
    <div className="min-h-screen flex bg-muted/30">
      <AdminSidebar sections={NAV} role={user.role} pendingReview={pendingReview} />

      <main className="flex-1 min-w-0">
        <div className="p-6 md:p-8 max-w-7xl mx-auto">
          {/* user info bar at top */}
          <div className="flex items-center justify-end gap-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">
                {(user.display_name || user.email)[0]?.toUpperCase()}
              </div>
              <div className="text-right">
                <p className="text-xs font-medium truncate">{user.display_name || user.email}</p>
                <Badge variant={roleColor as "default" | "secondary"} className="text-[10px] py-0">{roleLabel}</Badge>
              </div>
            </div>
            <form action="/admin/logout" method="POST">
              <Button type="submit" variant="outline" size="sm">
                <LogOut className="h-3 w-3 mr-2" />
                退出
              </Button>
            </form>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
