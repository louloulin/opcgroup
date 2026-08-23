"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save, Trash2, ArrowLeft } from "lucide-react";
import { apiFetch } from "@/lib/api";

type Field = { key: string; label: string; type: "text" | "textarea" | "url" | "date" | "number"; placeholder?: string };

export function ContentEditForm({
  table,
  id,
  label,
  fields,
  initial,
  currentUserId,
}: {
  table: string;
  id: string;
  label: string;
  fields: Field[];
  initial: Record<string, unknown>;
  currentUserId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const f of fields) {
      const raw = initial[f.key];
      v[f.key] = raw == null ? "" : String(raw);
    }
    return v;
  });

  function setVal(key: string, val: string) {
    setValues((s) => ({ ...s, [key]: val }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    setError(null);
    try {
      const r = await apiFetch(`/api/admin/content/${table}/${id === "new" ? "_" : id}`, {
        method: id === "new" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const j = await r.json();
      if (!r.ok) {
        setError(j.error ?? "保存失败");
        return;
      }
      startTransition(() => router.push(`/admin/${table}`));
      router.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }

  async function destroy() {
    if (id === "new") return;
    if (!confirm(`确定删除这条 ${label}？此操作不可撤销。`)) return;
    setBusy("delete");
    setError(null);
    try {
      const r = await apiFetch(`/api/admin/content/${table}/${id}`, { method: "DELETE" });
      const j = await r.json();
      if (!r.ok) {
        setError(j.error ?? "删除失败");
        return;
      }
      startTransition(() => router.push(`/admin/${table}`));
      router.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/admin/${table}`}><ArrowLeft className="h-4 w-4 mr-1" />返回 {label} 列表</Link>
          </Button>
          <h1 className="text-2xl font-bold mt-2">
            {id === "new" ? `新增${label}` : `编辑${label}`}
            <span className="ml-2 text-sm text-muted-foreground font-mono">{table}</span>
          </h1>
        </div>
        {id !== "new" && (
          <Button variant="destructive" size="sm" disabled={busy !== null || pending} onClick={destroy}>
            {busy === "delete" ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Trash2 className="h-4 w-4 mr-1" />}
            删除
          </Button>
        )}
      </div>

      {error && <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">{error}</p>}

      <form onSubmit={save}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">基本信息</CardTitle>
            <CardDescription>字段为空时不会更新原值（PATCH 语义）</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label htmlFor={f.key}>{f.label}</Label>
                {f.type === "textarea" ? (
                  <textarea
                    id={f.key}
                    name={f.key}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setVal(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    rows={f.key === "content" || f.key === "description" ? 6 : 3}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                ) : (
                  <Input
                    id={f.key}
                    name={f.key}
                    type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "url" ? "url" : "text"}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setVal(f.key, e.target.value)}
                    placeholder={f.placeholder}
                  />
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex items-center gap-3 mt-6">
          <Button type="submit" disabled={busy !== null || pending}>
            {busy === "save" || pending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
            {id === "new" ? "创建" : "保存"}
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link href={`/admin/${table}`}>取消</Link>
          </Button>
          <span className="text-xs text-muted-foreground ml-auto">操作人：{currentUserId.slice(0, 8)} · audit_log 自动记录</span>
        </div>
      </form>
    </div>
  );
}
