"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

const identityTypes = ["独立开发者", "自由职业者", "小团队创始人", "内容创作者", "电商卖家", "其他"];
const businessTypes = ["SaaS/软件", "电商", "内容创作", "咨询/服务", "教育培训", "AI/大模型", "设计", "其他"];

export default function RegisterPage() {
  const [submitted, setSubmitted] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    identity_type: "",
    business_type: "",
    project_name: "",
    description: "",
    website: "", // honeypot
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      try {
        const res = await apiFetch("/api/register", {
          method: "POST",
          body: JSON.stringify(form),
        });
        const r = (await res.json()) as {
          ok: boolean;
          error?: string;
          fieldErrors?: Record<string, string[]>;
        };
        if (r.ok) {
          setSubmitted(true);
        } else {
          setError(r.error || `HTTP ${res.status}`);
          if (r.fieldErrors) setFieldErrors(r.fieldErrors);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "网络错误");
      }
    });
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="text-4xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold mb-2">提交成功！</h2>
            <p className="text-muted-foreground mb-6">我们将尽快审核你的入驻申请，审核通过后会通过邮件通知你。</p>
            <Button asChild><Link href="/">返回首页</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="max-w-lg w-full">
        <CardHeader>
          <CardTitle className="text-2xl">创业者入驻</CardTitle>
          <p className="text-sm text-muted-foreground">加入 OPC Group，成为认证创业者</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Honeypot — must stay empty for real users */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="absolute opacity-0 pointer-events-none -left-[9999px]"
              aria-hidden="true"
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1 block">姓名</label>
                <Input
                  placeholder="你的姓名"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                {fieldErrors.name?.map((m, i) => <p key={i} className="text-xs text-red-500 mt-1">{m}</p>)}
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">手机号</label>
                <Input
                  placeholder="手机号码"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
                {fieldErrors.phone?.map((m, i) => <p key={i} className="text-xs text-red-500 mt-1">{m}</p>)}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">邮箱</label>
              <Input
                placeholder="your@email.com"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              {fieldErrors.email?.map((m, i) => <p key={i} className="text-xs text-red-500 mt-1">{m}</p>)}
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">身份类型</label>
              <Select
                value={form.identity_type ?? ""}
                onValueChange={(v) => setForm({ ...form, identity_type: v ?? "" })}
              >
                <SelectTrigger><SelectValue placeholder="选择身份类型" /></SelectTrigger>
                <SelectContent>
                  {identityTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
              {fieldErrors.identity_type?.map((m, i) => <p key={i} className="text-xs text-red-500 mt-1">{m}</p>)}
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">业务类型</label>
              <Select
                value={form.business_type ?? ""}
                onValueChange={(v) => setForm({ ...form, business_type: v ?? "" })}
              >
                <SelectTrigger><SelectValue placeholder="选择业务类型" /></SelectTrigger>
                <SelectContent>
                  {businessTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
              {fieldErrors.business_type?.map((m, i) => <p key={i} className="text-xs text-red-500 mt-1">{m}</p>)}
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">项目/产品名称</label>
              <Input
                placeholder="你的项目或产品名称"
                value={form.project_name}
                onChange={(e) => setForm({ ...form, project_name: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">简介</label>
              <textarea
                className="w-full min-h-[80px] rounded-md border bg-background px-3 py-2 text-sm"
                placeholder="简单介绍你的项目或业务..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}

            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "提交中..." : "提交入驻申请"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
