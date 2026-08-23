"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, Eye, EyeOff, Key } from "lucide-react";
import { apiFetch } from "@/lib/api";

const PROVIDERS = [
  { value: "openai", label: "OpenAI", models: ["gpt-4o-mini", "gpt-4o", "gpt-3.5-turbo"], baseUrl: "https://api.openai.com/v1" },
  { value: "deepseek", label: "DeepSeek", models: ["deepseek-chat", "deepseek-reasoner"], baseUrl: "https://api.deepseek.com/v1" },
  { value: "minimax", label: "MiniMax", models: ["MiniMax-ABAB6.5s-chat"], baseUrl: "https://api.minimax.io/v1" },
  { value: "anthropic", label: "Anthropic", models: ["claude-3-5-haiku-latest", "claude-3-5-sonnet-latest"], baseUrl: "https://api.anthropic.com" },
  { value: "custom", label: "自定义 (OpenAI 兼容)", models: [], baseUrl: "" },
];

export function LLMPreferencesForm({ currentProvider, currentModel, currentApiKey, currentBaseUrl }: {
  currentProvider: string;
  currentModel: string;
  currentApiKey?: string;
  currentBaseUrl?: string;
}) {
  const router = useRouter();
  const [provider, setProvider] = useState(currentProvider);
  const [model, setModel] = useState(currentModel);
  const [apiKey, setApiKey] = useState(currentApiKey || "");
  const [baseUrl, setBaseUrl] = useState(currentBaseUrl || "");
  const [showKey, setShowKey] = useState(false);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const selectedProvider = PROVIDERS.find((p) => p.value === provider);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await apiFetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferred_provider: provider,
          preferred_model: model,
          preferred_api_key: apiKey,
          preferred_base_url: baseUrl || selectedProvider?.baseUrl || "",
        }),
      });
      const j = await r.json();
      if (r.ok) {
        setMsg("已保存");
        router.refresh();
      } else {
        setMsg(j.error ?? "保存失败");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="provider">AI 提供商</Label>
        <Select value={provider ?? ""} onValueChange={(v) => {
          setProvider(v ?? "");
          setModel("");
          const sp = PROVIDERS.find((p) => p.value === v);
          if (sp && sp.baseUrl) setBaseUrl(sp.baseUrl);
          if (v !== "custom") setApiKey("");
        }}>
          <SelectTrigger><SelectValue placeholder="选择提供商" /></SelectTrigger>
          <SelectContent>
            {PROVIDERS.map((p) => (
              <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="model">模型</Label>
        {selectedProvider && selectedProvider.models.length > 0 ? (
          <Select value={model} onValueChange={(v) => setModel(v ?? "")}>
            <SelectTrigger><SelectValue placeholder="选择模型" /></SelectTrigger>
            <SelectContent>
              {selectedProvider.models.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
              <SelectItem value="custom">自定义...</SelectItem>
            </SelectContent>
          </Select>
        ) : (
          <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="模型名称，如 gpt-4o-mini" />
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="apiKey" className="flex items-center gap-1.5">
          <Key className="h-3.5 w-3.5" /> API Key
        </Label>
        <div className="relative">
          <Input
            id="apiKey"
            type={showKey ? "text" : "password"}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={provider === "custom" ? "sk-..." : `留空则使用系统全局 ${selectedProvider?.label || ""} Key`}
            className="pr-10"
          />
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => setShowKey(!showKey)}
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {provider === "custom"
            ? "自定义提供商需填写 API Key"
            : "留空使用管理员在 /admin/models 配置的全局密钥，填写则优先使用你的个人密钥"}
        </p>
      </div>
      {provider === "custom" && (
        <div className="space-y-2">
          <Label htmlFor="baseUrl">Base URL</Label>
          <Input
            id="baseUrl"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://your-api.example.com/v1"
          />
        </div>
      )}
      {msg && (
        <p className={`text-sm ${msg === "已保存" ? "text-emerald-600" : "text-destructive"}`}>{msg}</p>
      )}
      <Button type="submit" disabled={pending} className="gap-2">
        <Check className="h-4 w-4" />{pending ? "保存中..." : "保存偏好"}
      </Button>
    </form>
  );
}
