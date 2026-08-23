"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiFetch } from "@/lib/api";

export function NewSourceForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<"rss" | "json-api" | "csv" | "url-quote" | "flight" | "html-scrape">("rss");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [target, setTarget] = useState<"product" | "news" | "community" | "radar" | "event" | "tool" | "venue">("product");
  const [maxItems, setMaxItems] = useState("30");
  const [json, setJson] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    let config: Record<string, unknown> = { url, maxItems: Number(maxItems) || 30 };
    if (kind === "json-api" && json) {
      try { config = { ...config, ...JSON.parse(json) }; }
      catch { setErr("config JSON 无效"); return; }
    }
    start(async () => {
      const r = await apiFetch("/api/admin/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, kind, target_type: target, config }),
      });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? "失败"); return; }
      router.push("/admin/sources");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 bg-card border rounded-xl p-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>名称</Label>
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Hacker News Frontpage" />
        </div>
        <div className="space-y-2">
          <Label>类型</Label>
          <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
            <SelectTrigger><SelectValue/></SelectTrigger>
            <SelectContent>
              <SelectItem value="rss">RSS / Atom</SelectItem>
              <SelectItem value="json-api">JSON API</SelectItem>
              <SelectItem value="csv">CSV</SelectItem>
              <SelectItem value="url-quote">URL 摘要</SelectItem>
              <SelectItem value="flight">Flight 抓取</SelectItem>
              <SelectItem value="html-scrape">HTML 抓取</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>URL</Label>
          <Input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://hnrss.org/frontpage" />
        </div>
        <div className="space-y-2">
          <Label>目标模块</Label>
          <Select value={target} onValueChange={(v) => setTarget(v as typeof target)}>
            <SelectTrigger><SelectValue/></SelectTrigger>
            <SelectContent>
              <SelectItem value="product">产品</SelectItem>
              <SelectItem value="news">资讯</SelectItem>
              <SelectItem value="community">社区</SelectItem>
              <SelectItem value="radar">雷达</SelectItem>
              <SelectItem value="event">赛事</SelectItem>
              <SelectItem value="tool">工具</SelectItem>
              <SelectItem value="venue">场地</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>最大条目数</Label>
        <Input type="number" value={maxItems} onChange={(e) => setMaxItems(e.target.value)} min={1} max={200} />
      </div>

      {kind === "json-api" && (
        <div className="space-y-2">
          <Label>额外 config（JSON）</Label>
          <Textarea rows={3} value={json} onChange={(e) => setJson(e.target.value)} placeholder='{"itemPath":"items","titleField":"title"}' />
        </div>
      )}

      {err && <div className="text-sm text-destructive">{err}</div>}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>创建（默认禁用）</Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>取消</Button>
      </div>
    </form>
  );
}
