"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiFetch } from "@/lib/api";

const PROVIDER_DEFAULTS: Record<string, { model: string; baseUrl: string; placeholderKey: string }> = {
  openai:    { model: "gpt-4o-mini",            baseUrl: "https://api.openai.com/v1",  placeholderKey: "sk-…" },
  anthropic: { model: "claude-3-5-haiku-latest", baseUrl: "https://api.anthropic.com",   placeholderKey: "sk-ant-…" },
  deepseek:  { model: "deepseek-chat",           baseUrl: "https://api.deepseek.com/v1", placeholderKey: "sk-…" },
  minimax:   { model: "MiniMax-ABAB6.5s-chat",   baseUrl: "https://api.minimax.io/v1",   placeholderKey: "MiniMax key" },
  custom:    { model: "",                         baseUrl: "",                              placeholderKey: "your-provider-key" },
};

export function NewModelForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [provider, setProvider] = useState<keyof typeof PROVIDER_DEFAULTS>("openai");
  const [label, setLabel] = useState("OpenAI · gpt-4o-mini");
  const [modelName, setModelName] = useState(PROVIDER_DEFAULTS.openai.model);
  const [baseUrl, setBaseUrl] = useState(PROVIDER_DEFAULTS.openai.baseUrl);
  const [apiKey, setApiKey] = useState("");
  const [maxTokens, setMaxTokens] = useState(2048);
  const [temperature, setTemperature] = useState(0);
  const [setDefault, setSetDefault] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function onProviderChange(v: string | null) {
    const p = v as keyof typeof PROVIDER_DEFAULTS;
    setProvider(p);
    setModelName(PROVIDER_DEFAULTS[p].model);
    setBaseUrl(PROVIDER_DEFAULTS[p].baseUrl);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    start(async () => {
      const r = await apiFetch("/api/admin/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, provider, model_name: modelName, base_url: baseUrl || null, api_key: apiKey, max_tokens: maxTokens, temperature, is_default: setDefault }),
      });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? "失败"); return; }
      router.push("/admin/models");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 bg-card border rounded-xl p-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>Provider</Label>
          <Select value={provider} onValueChange={onProviderChange}>
            <SelectTrigger><SelectValue/></SelectTrigger>
            <SelectContent>
              <SelectItem value="openai">OpenAI</SelectItem>
              <SelectItem value="anthropic">Anthropic</SelectItem>
              <SelectItem value="deepseek">DeepSeek</SelectItem>
              <SelectItem value="minimax">MiniMax</SelectItem>
              <SelectItem value="custom">自定义 OpenAI-compatible</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="label">标签</Label>
          <Input id="label" required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="生产环境 / 测试用 等"/>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="model">模型名</Label>
        <Input id="model" required value={modelName} onChange={(e) => setModelName(e.target.value)} placeholder="gpt-4o-mini / deepseek-chat / MiniMax-ABAB6.5s-chat / …"/>
      </div>

      <div className="space-y-2">
        <Label htmlFor="baseUrl">Base URL（留空用默认）</Label>
        <Input id="baseUrl" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder={PROVIDER_DEFAULTS[provider].baseUrl || "https://your-provider/v1"}/>
      </div>

      <div className="space-y-2">
        <Label htmlFor="apiKey">API Key</Label>
        <Input id="apiKey" required type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={PROVIDER_DEFAULTS[provider].placeholderKey}/>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="maxTokens">max_tokens</Label>
          <Input id="maxTokens" type="number" value={maxTokens} onChange={(e) => setMaxTokens(Number(e.target.value))} min={64} max={32768}/>
        </div>
        <div className="space-y-2">
          <Label htmlFor="temperature">temperature</Label>
          <Input id="temperature" type="number" value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} min={0} max={2} step={0.1}/>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={setDefault} onChange={(e) => setSetDefault(e.target.checked)} className="rounded border"/>
        <span>创建后立即设为默认模型</span>
      </label>

      {err && <div className="text-sm text-destructive">{err}</div>}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>创建并启用</Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>取消</Button>
      </div>
    </form>
  );
}
