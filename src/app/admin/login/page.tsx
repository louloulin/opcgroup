"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

type Mode = "sign-in" | "sign-up";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "/admin";

  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const r = await apiFetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, email, password, displayName }),
      });
      const j = await r.json();
      if (!r.ok) {
        setError(j.error ?? "登录失败");
        return;
      }
      if (j.needsProvisioning) {
        setError("账号未授权。管理员请先执行：pnpm admin:create " + email);
        return;
      }
      if (mode === "sign-up") {
        setInfo("注册成功。请用管理员工具授权后重新登录。");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "网络错误");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="text-center space-y-2">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">OG</div>
          <span className="text-xl font-bold">OPC Group Admin</span>
        </Link>
        <p className="text-sm text-muted-foreground">管理员登录 · AI Agent 数据闭环后台</p>
      </div>

      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex gap-2 mb-6">
          <Button type="button" variant={mode === "sign-in" ? "default" : "outline"} size="sm" onClick={() => setMode("sign-in")} className="flex-1">登录</Button>
          <Button type="button" variant={mode === "sign-up" ? "default" : "outline"} size="sm" onClick={() => setMode("sign-up")} className="flex-1">注册</Button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">邮箱</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">密码</Label>
            <Input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 8 位" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} />
          </div>
          {mode === "sign-up" && (
            <div className="space-y-2">
              <Label htmlFor="displayName">显示名称（可选）</Label>
              <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="管理员" />
            </div>
          )}
          {error && <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
          {info && <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">{info}</div>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "处理中…" : mode === "sign-in" ? "登录" : "注册"}</Button>
        </form>
      </div>
      <p className="text-xs text-center text-muted-foreground">注册后需由超级管理员在 users 表添加 row 并设置 role 字段。</p>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
      <Suspense fallback={<div className="text-muted-foreground">加载中…</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
