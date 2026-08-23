"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FlaskConical, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";

export type EditableModel = {
  id: string;
  label: string;
  provider: string;
  model_name: string;
  base_url: string | null;
  api_key: string;
  max_tokens: number;
  temperature: number;
  enabled: boolean;
  is_default: boolean;
  last_error: string | null;
};

const PROVIDER_DEFAULTS: Record<string, { placeholderModel: string; baseUrl: string; placeholderKey: string }> = {
  openai:    { placeholderModel: "gpt-4o-mini",            baseUrl: "https://api.openai.com/v1",  placeholderKey: "sk-…" },
  anthropic: { placeholderModel: "claude-3-5-haiku-latest", baseUrl: "https://api.anthropic.com",   placeholderKey: "sk-ant-…" },
  deepseek:  { placeholderModel: "deepseek-chat",           baseUrl: "https://api.deepseek.com/v1", placeholderKey: "sk-…" },
  minimax:   { placeholderModel: "MiniMax-ABAB6.5s-chat",   baseUrl: "https://api.minimax.io/v1",   placeholderKey: "MiniMax key" },
  custom:    { placeholderModel: "your-model-name",         baseUrl: "https://your-provider/v1",    placeholderKey: "your-provider-key" },
};

function keyMask(key: string | null | undefined): string {
  const k = key ?? "";
  if (k.length < 8) return "••••";
  return `${k.slice(0, 4)}…${k.slice(-4)}`;
}

export function EditModelForm({ initial }: { initial: EditableModel }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string; duration_ms?: number; model?: string } | null>(null);

  const [label, setLabel] = useState(initial.label);
  const [provider, setProvider] = useState(initial.provider);
  const [modelName, setModelName] = useState(initial.model_name);
  const [baseUrl, setBaseUrl] = useState(initial.base_url ?? "");
  const [apiKey, setApiKey] = useState("");
  const [maxTokens, setMaxTokens] = useState(initial.max_tokens);
  const [temperature, setTemperature] = useState(initial.temperature);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [err, setErr] = useState<string | null>(null);
  // Track whether the user has manually touched the model name / base URL.
  // When false, switching provider may auto-refresh them; when true, the
  // user's value is preserved across provider changes. Prevents the
  // "admin 切了 provider 但 base_url 仍指上一个 provider" no-op hazard.
  const [userTouchedModelName, setUserTouchedModelName] = useState(false);
  const [userTouchedBaseUrl, setUserTouchedBaseUrl] = useState(false);

  function onProviderChange(v: string) {
    setProvider(v);
    const pd = PROVIDER_DEFAULTS[v];
    const allDefaults = Object.values(PROVIDER_DEFAULTS);
    // Only auto-refresh when the user has not customised the field, or
    // when the current value still matches a previous provider's default
    // (i.e. the user never moved off the suggested value).
    const modelNameStillDefault = !modelName || allDefaults.some(p => p.placeholderModel === modelName);
    const baseUrlStillDefault = !baseUrl || allDefaults.some(p => p.baseUrl === baseUrl);
    if (!userTouchedModelName || modelNameStillDefault) {
      setModelName(pd.placeholderModel);
    }
    if (!userTouchedBaseUrl || baseUrlStillDefault) {
      setBaseUrl(pd.baseUrl);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setTestResult(null);
    const body: Record<string, unknown> = {
      label,
      provider,
      model_name: modelName,
      base_url: baseUrl.trim() || null,
      max_tokens: maxTokens,
      temperature,
      enabled,
    };
    if (apiKey.trim()) body.api_key = apiKey.trim();

    start(async () => {
      const r = await apiFetch(`/api/admin/models/${initial.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error ?? `保存失败 (HTTP ${r.status})`); return; }
      router.push("/admin/models");
      router.refresh();
    });
  }

  async function runTest() {
    setTestResult(null);
    setErr(null);
    setTesting(true);
    try {
      // If user typed a new api_key, persist first so the test endpoint sees it
      if (apiKey.trim()) {
        const patchRes = await apiFetch(`/api/admin/models/${initial.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ api_key: apiKey.trim() }),
        });
        if (!patchRes.ok) {
          const j = await patchRes.json().catch(() => ({}));
          setTestResult({ ok: false, msg: `保存新 key 失败: ${j.error ?? patchRes.status}` });
          return;
        }
        setApiKey(""); // clear so subsequent save doesn't re-patch
      }
      const r = await apiFetch(`/api/admin/models/${initial.id}/test`, { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        setTestResult({ ok: false, msg: j.error ?? `HTTP ${r.status}` });
      } else {
        setTestResult({ ok: true, msg: j.reply ?? "ok", duration_ms: j.duration_ms, model: j.model });
        router.refresh();
      }
    } catch (e) {
      setTestResult({ ok: false, msg: e instanceof Error ? e.message : String(e) });
    } finally {
      setTesting(false);
    }
  }

  const keyIsPlaceholder = String(initial.api_key).startsWith("__set_");
  const pd = PROVIDER_DEFAULTS[provider] ?? PROVIDER_DEFAULTS.custom;

  return (
    <form onSubmit={submit} className="space-y-4 bg-card border rounded-xl p-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>Provider</Label>
          <Select value={provider} onValueChange={(v) => onProviderChange(v as string)}>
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
        <Input id="model" required value={modelName} onChange={(e) => { setModelName(e.target.value); setUserTouchedModelName(true); }} placeholder={pd.placeholderModel}/>
      </div>

      <div className="space-y-2">
        <Label htmlFor="baseUrl">Base URL（留空用默认）</Label>
        <Input id="baseUrl" value={baseUrl} onChange={(e) => { setBaseUrl(e.target.value); setUserTouchedBaseUrl(true); }} placeholder={pd.baseUrl}/>
      </div>

      <div className="space-y-2">
        <Label htmlFor="apiKey">API Key</Label>
        <div className="flex gap-2">
          <Input
            id="apiKey"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={keyIsPlaceholder ? "未设置（占位符 " + initial.api_key + "）" : "当前: " + keyMask(initial.api_key) + "（留空则保持不变）"}
          />
          <Button type="button" variant="outline" disabled={testing} onClick={runTest}>
            {testing ? <Loader2 className="h-4 w-4 mr-1 animate-spin"/> : <FlaskConical className="h-4 w-4 mr-1"/>}
            测试连接
          </Button>
        </div>
        {testResult && (
          <div className={`text-xs flex items-start gap-2 rounded-md border p-2 ${testResult.ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>
            {testResult.ok ? <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0"/> : <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0"/>}
            <div className="flex-1">
              {testResult.ok ? (
                <>
                  <div>连接成功 · {testResult.model} · {testResult.duration_ms}ms</div>
                  {testResult.msg && <div className="font-mono mt-1">回复: {testResult.msg.slice(0, 60)}</div>}
                </>
              ) : (
                <div>{testResult.msg}</div>
              )}
            </div>
          </div>
        )}
        {initial.last_error && (
          <p className="text-xs text-destructive flex items-start gap-2">
            <AlertCircle className="h-3 w-3 mt-0.5 shrink-0"/>
            最近一次错误: {initial.last_error.slice(0, 200)}
          </p>
        )}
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
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="rounded border"/>
        <span>启用此模型</span>
        {initial.is_default && <span className="text-xs text-muted-foreground">（当前为默认模型；在列表页用"设为默认"切换）</span>}
      </label>

      {err && <div className="text-sm text-destructive">{err}</div>}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 mr-1 animate-spin"/> : null}保存修改</Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>取消</Button>
      </div>
    </form>
  );
}
