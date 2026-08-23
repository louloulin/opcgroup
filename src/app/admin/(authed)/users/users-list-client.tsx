"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, Shield, Calendar, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

type UserRow = {
  id: string;
  email: string;
  display_name: string | null;
  role: "admin" | "editor" | "viewer";
  created_at: string;
};

const roleLabel: Record<string, string> = {
  admin: "超级管理员",
  editor: "编辑",
  viewer: "用户",
};

const roleColor: Record<string, "default" | "secondary" | "outline"> = {
  admin: "default",
  editor: "secondary",
  viewer: "outline",
};

export function UsersList({ users, currentUserId }: { users: UserRow[]; currentUserId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function changeRole(id: string, role: "admin" | "editor" | "viewer") {
    setBusy(id);
    setError(null);
    try {
      const r = await apiFetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const j = await r.json();
      if (!r.ok) {
        setError(j.error ?? "更新失败");
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("网络错误");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-destructive">错误: {error}</p>}
      {users.map((u) => {
        const isSelf = u.id === currentUserId;
        return (
          <Card key={u.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0">
                    {(u.display_name || u.email || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant={roleColor[u.role] || "outline"} className="gap-1">
                        <Shield className="h-3 w-3" />{roleLabel[u.role] || u.role}
                      </Badge>
                      {isSelf && <Badge variant="outline" className="text-[10px]">你</Badge>}
                    </div>
                    <div className="text-sm font-medium truncate">{u.display_name || "未命名"}</div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                      <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{u.email}</span>
                      <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(u.created_at).toLocaleDateString("zh-CN")}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-muted-foreground">角色</span>
                  <Select
                    value={u.role}
                    onValueChange={(v) => changeRole(u.id, v as "admin" | "editor" | "viewer")}
                    disabled={busy === u.id || pending || isSelf}
                  >
                    <SelectTrigger className="h-9 w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="viewer">用户</SelectItem>
                      <SelectItem value="editor">编辑</SelectItem>
                      <SelectItem value="admin">超级管理员</SelectItem>
                    </SelectContent>
                  </Select>
                  {busy === u.id && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                </div>
              </div>
            </CardHeader>
          </Card>
        );
      })}
    </div>
  );
}
