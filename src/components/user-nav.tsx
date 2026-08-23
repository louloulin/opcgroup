"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { User, Settings, LogIn } from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

type Profile = {
  id: string;
  email: string;
  display_name: string | null;
  role: string;
};

export function UserNav() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/auth/profile")
      .then((r) => r.ok ? r.json() : null)
      .then((j) => setProfile(j?.profile ?? null))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />;
  }

  if (!profile) {
    return (
      <Button variant="outline" size="sm" asChild className="gap-1.5">
        <Link href="/login"><LogIn className="h-3.5 w-3.5" />登录</Link>
      </Button>
    );
  }

  const initial = (profile.display_name || profile.email)[0]?.toUpperCase() || "?";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full h-8 w-8 bg-primary/10 text-primary font-medium text-sm">
          {initial}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <div className="px-2 py-1.5">
          <p className="text-sm font-medium">{profile.display_name || "用户"}</p>
          <p className="text-xs text-muted-foreground truncate">{profile.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Link href="/profile" className="cursor-pointer"><User className="h-4 w-4 mr-2" />个人中心</Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link href="/settings" className="cursor-pointer"><Settings className="h-4 w-4 mr-2" />偏好设置</Link>
        </DropdownMenuItem>
        {profile.role === "admin" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Link href="/admin" className="cursor-pointer">⚙️ 管理后台</Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <form action="/api/auth/logout" method="POST" className="w-full">
            <button type="submit" className="flex items-center w-full text-sm text-destructive cursor-pointer">
              退出登录
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
