"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Pencil, Trash2, Check } from "lucide-react";
import { apiFetch } from "@/lib/api";

type Field = { key: string; label: string; type: "text" | "textarea" };

export function EditItemActions({
  table,
  id,
  fields,
  values,
}: {
  table: string;
  id: string;
  fields: Field[];
  values: Record<string, unknown>;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [formValues, setFormValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of fields) init[f.key] = String(values[f.key] ?? "");
    return init;
  });
  const [error, setError] = useState<string | null>(null);

  function save() {
    setError(null);
    startTransition(async () => {
      const r = await apiFetch(`/api/admin/content/${table}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formValues),
      });
      const j = await r.json();
      if (!r.ok) { setError(j.error ?? "更新失败"); return; }
      setEditing(false);
      router.refresh();
    });
  }

  function remove() {
    if (!confirm("确认删除？此操作不可恢复。")) return;
    startTransition(async () => {
      const r = await apiFetch(`/api/admin/content/${table}/${id}`, { method: "DELETE" });
      if (!r.ok) { const j = await r.json().catch(() => ({})); setError(j.error ?? "删除失败"); return; }
      router.refresh();
    });
  }

  if (editing) {
    return (
      <div className="space-y-3 mt-2 p-3 border rounded-lg bg-muted/20">
        {fields.map((f) => (
          <div key={f.key} className="space-y-1">
            <Label className="text-xs">{f.label}</Label>
            {f.type === "textarea" ? (
              <Textarea value={formValues[f.key]} onChange={(e) => setFormValues((v) => ({ ...v, [f.key]: e.target.value }))} rows={2} className="text-sm" />
            ) : (
              <Input value={formValues[f.key]} onChange={(e) => setFormValues((v) => ({ ...v, [f.key]: e.target.value }))} className="text-sm" />
            )}
          </div>
        ))}
        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex gap-2">
          <Button size="sm" onClick={save} disabled={pending} className="gap-1"><Check className="h-3 w-3"/>保存</Button>
          <Button size="sm" variant="outline" onClick={() => setEditing(false)}>取消</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-1">
      <Button size="sm" variant="ghost" onClick={() => setEditing(true)} className="gap-1">
        <Pencil className="h-3 w-3"/>编辑
      </Button>
      <Button size="sm" variant="ghost" onClick={remove} disabled={pending} className="gap-1 text-destructive hover:text-destructive">
        <Trash2 className="h-3 w-3"/>删除
      </Button>
    </div>
  );
}
