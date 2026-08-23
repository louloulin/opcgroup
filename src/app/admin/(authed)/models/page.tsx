import Link from "next/link";
import { EmptyState } from "@/components/admin/empty-state";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Cpu, Plus, Star, CheckCircle2, AlertCircle, Activity, Power, Pencil } from "lucide-react";
import { SetDefaultButton, ToggleModelButton, TestModelButton } from "./buttons";

export const dynamic = "force-dynamic";

async function loadModels() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("ai_models")
    .select("id,label,provider,model_name,base_url,api_key,is_default,enabled,last_used_at,last_error,max_tokens,temperature,created_at")
    .order("is_default", { ascending: false })
    .order("provider")
    .order("label");
  return data ?? [];
}


type KeyState = "real" | "placeholder" | "empty";
function classifyKey(api_key: string | null | undefined): KeyState {
  if (!api_key) return "empty";
  if (api_key.startsWith("__set_")) return "placeholder";
  return "real";
}
const keyBadgeClass: Record<KeyState, string> = {
  real:       "bg-emerald-100 text-emerald-700 border-emerald-200",
  placeholder:"bg-amber-100  text-amber-700  border-amber-200",
  empty:      "bg-red-100    text-red-700    border-red-200",
};
const keyBadgeLabel: Record<KeyState, string> = {
  real:        "Key: 已配置",
  placeholder: "Key: 占位符（不生效）",
  empty:       "Key: 空",
};

const providerColor: Record<string, "default" | "secondary" | "outline"> = {
  openai: "default", anthropic: "secondary", deepseek: "outline", minimax: "outline", custom: "outline",
};

export default async function AdminModelsPage() {
  const models = await loadModels();
  const placeholderCount = models.filter((m) => classifyKey(m.api_key) === "placeholder").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Cpu className="h-7 w-7"/>AI 模型</h1>
          <p className="text-muted-foreground mt-1">动态切换 LLM provider · 支持 OpenAI / Anthropic / DeepSeek / MiniMax / 自定义</p>
        </div>
        <Button asChild><Link href="/admin/models/new"><Plus className="h-4 w-4 mr-1"/>新增</Link></Button>
      </div>

      {models.length === 0 ? (
        <EmptyState kind="cpu" message="暂无模型" />
      ) : (
        <>
        {placeholderCount > 0 && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <strong>{placeholderCount}</strong> 行的 API key 是占位符（<code>__set_*</code>），系统不会用它们。请点「编辑」填写真实 key。
          </div>
        )}
        <div className="grid gap-3">
          {models.map((m) => {
            const keyState = classifyKey(m.api_key);
            const isPlaceholder = keyState === "placeholder";
            return (
              <Card key={m.id} className={isPlaceholder ? "opacity-60" : undefined}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Badge variant={providerColor[m.provider] ?? "outline"}>{m.provider}</Badge>
                        <Badge variant="outline" className="font-mono text-xs">{m.model_name}</Badge>
                        {m.is_default && <Badge variant="default" className="gap-1"><Star className="h-3 w-3"/>默认</Badge>}
                        {m.enabled ? <Badge variant="secondary">启用</Badge> : <Badge variant="outline">禁用</Badge>}
                        <span className={`inline-flex items-center rounded-md border px-1.5 py-0 text-[10px] font-medium ${keyBadgeClass[keyState]}`}>{keyBadgeLabel[keyState]}</span>
                      </div>
                      <CardTitle className="text-base">{m.label}</CardTitle>
                      <CardDescription className="font-mono text-xs truncate">{m.base_url || "(默认 base URL)"} · temp={m.temperature} · max_tokens={m.max_tokens}</CardDescription>
                    </div>
                    <div className="flex flex-col gap-2 items-end">
                      {!m.is_default && <SetDefaultButton modelId={m.id}/>}
                      <div className="flex gap-1">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/admin/models/${m.id}/edit`}><Pencil className="h-3 w-3 mr-1"/>编辑</Link>
                        </Button>
                        <TestModelButton modelId={m.id}/>
                        <ToggleModelButton modelId={m.id} enabled={m.enabled}/>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="text-xs space-y-1">
                  {m.last_used_at && (
                    <p className="text-muted-foreground flex items-center gap-2"><Activity className="h-3 w-3"/>上次使用 {new Date(m.last_used_at).toLocaleString("zh-CN")}</p>
                  )}
                  {m.last_error && (
                    <p className="text-destructive flex items-start gap-2"><AlertCircle className="h-3 w-3 mt-0.5 shrink-0"/>{m.last_error.slice(0, 200)}</p>
                  )}
                  {!m.last_used_at && !m.last_error && (
                    <p className="text-muted-foreground flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-emerald-600"/>就绪</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">环境变量回退</CardTitle>
          <CardDescription>如果 ai_models 表中没有启用的默认模型，系统自动按以下顺序检测 env vars：</CardDescription>
        </CardHeader>
        <CardContent className="text-xs space-y-1 font-mono text-muted-foreground">
          <p>1. OPENAI_API_KEY    → openai / gpt-4o-mini</p>
          <p>2. ANTHROPIC_API_KEY → anthropic / claude-3-5-haiku-latest</p>
          <p>3. DEEPSEEK_API_KEY  → deepseek / deepseek-chat</p>
          <p>4. MINIMAX_API_KEY   → minimax / MiniMax-ABAB6.5s-chat</p>
          <p className="mt-2">优先级：DB 默认模型 &gt; 环境变量 &gt; 规则化 fallback（无网络）</p>
        </CardContent>
      </Card>
    </div>
  );
}
