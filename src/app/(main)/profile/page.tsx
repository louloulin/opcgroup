import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Mail, Shield, Settings, LogOut } from "lucide-react";
import Link from "next/link";
import { UpdateProfileForm } from "./update-form";
import { DataPortabilityPanel } from "./data-portability-panel";
import { IdentityCard } from "./identity-card";

export const dynamic = "force-dynamic";

export const metadata = { title: "个人中心" };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createServerSupabase();
  let authEmail = user.email;
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    if (data.user?.email) authEmail = data.user.email;
  }

  const roleLabel = user.role === "admin" ? "超级管理员" : user.role === "editor" ? "编辑" : "用户";
  const roleColor = user.role === "admin" ? "default" : user.role === "editor" ? "secondary" : "outline";

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-primary/10 text-primary text-2xl font-bold mb-4">
            {(user.display_name || user.email)[0]?.toUpperCase()}
          </div>
          <h1 className="text-2xl font-bold">{user.display_name || "用户"}</h1>
          <Badge variant={roleColor as "default" | "secondary" | "outline"} className="mt-2">{roleLabel}</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><User className="h-5 w-5" />基本信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">邮箱</p>
                <p className="text-sm font-medium">{authEmail}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">角色</p>
                <p className="text-sm font-medium">{roleLabel}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Settings className="h-5 w-5" />修改资料</CardTitle>
          </CardHeader>
          <CardContent>
            <UpdateProfileForm currentName={user.display_name || ""} />
          </CardContent>
        </Card>

        <IdentityCard userId={user.id} />

        <DataPortabilityPanel />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1 gap-2" asChild>
            <Link href="/settings"><Settings className="h-4 w-4" />偏好设置</Link>
          </Button>
          <form action="/api/auth/logout" method="POST" className="flex-1">
            <Button type="submit" variant="destructive" className="w-full gap-2">
              <LogOut className="h-4 w-4" />退出登录
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
