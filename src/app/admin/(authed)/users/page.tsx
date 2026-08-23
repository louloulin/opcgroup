import { getAdminClient } from "@/lib/supabase/admin";
import { EmptyState } from "@/components/admin/empty-state";
import { requireUser, AuthError } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Shield, UserCheck } from "lucide-react";
import { UsersList } from "./users-list-client";

export const dynamic = "force-dynamic";

async function loadUsers() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("users")
    .select("id,email,display_name,role,created_at")
    .order("created_at", { ascending: false });
  return data ?? [];
}

export default async function AdminUsersPage() {
  let me;
  try {
    me = await requireUser("admin");
  } catch (e) {
    if (e instanceof AuthError) redirect("/admin/login");
    throw e;
  }

  const users = await loadUsers();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Users className="h-7 w-7" />用户与权限</h1>
        <p className="text-muted-foreground mt-1">{users.length} 个账号 · 调整角色实时生效</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>角色说明</CardTitle>
          <CardDescription>三级权限：超级管理员 &gt; 编辑 &gt; 用户</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
              <div className="font-semibold flex items-center gap-1.5"><Shield className="h-4 w-4 text-primary" />超级管理员 (admin)</div>
              <p className="text-xs text-muted-foreground mt-1">完整权限，包括 AI 模型配置、删除操作、修改其他用户角色</p>
            </div>
            <div className="p-3 rounded-lg bg-secondary/30 border border-secondary">
              <div className="font-semibold flex items-center gap-1.5"><UserCheck className="h-4 w-4" />编辑 (editor)</div>
              <p className="text-xs text-muted-foreground mt-1">审核 / 编辑内容、不能改模型、不能改用户角色</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/30 border">
              <div className="font-semibold flex items-center gap-1.5"><UserCheck className="h-4 w-4 text-muted-foreground" />用户 (viewer)</div>
              <p className="text-xs text-muted-foreground mt-1">前台访问 + /profile + /settings，无后台权限</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {users.length === 0 ? (
        <EmptyState kind="users" message="暂无账号" />
      ) : (
        <UsersList users={users as Parameters<typeof UsersList>[0]["users"]} currentUserId={me.id} />
      )}
    </div>
  );
}
