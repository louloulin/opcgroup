import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Settings, Bot, Sparkles, Shield } from "lucide-react";
import { LLMPreferencesForm } from "./llm-form";

export const dynamic = "force-dynamic";

export const metadata = { title: "偏好设置" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createServerSupabase();
  let prefs = {
    preferred_provider: "openai",
    preferred_model: "",
    preferred_api_key: "",
    preferred_base_url: "",
  };
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    const meta = data.user?.user_metadata || {};
    prefs = {
      preferred_provider: meta.preferred_provider || "openai",
      preferred_model: meta.preferred_model || "",
      preferred_api_key: meta.preferred_api_key || "",
      preferred_base_url: meta.preferred_base_url || "",
    };
  }

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Settings className="h-6 w-6" />偏好设置</h1>
          <p className="text-muted-foreground mt-1">自定义你的 OPC Group 体验</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-violet-500" />
              AI 助手偏好
            </CardTitle>
            <CardDescription>选择你在 /chat 中使用的 AI 模型，可配置个人 API Key</CardDescription>
          </CardHeader>
          <CardContent>
            <LLMPreferencesForm
              currentProvider={prefs.preferred_provider}
              currentModel={prefs.preferred_model}
              currentApiKey={prefs.preferred_api_key}
              currentBaseUrl={prefs.preferred_base_url}
            />
          </CardContent>
        </Card>

        <Card className="border-violet-500/20 bg-violet-500/5">
          <CardContent className="py-4 flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-violet-500 mt-0.5 shrink-0" />
            <div className="text-sm">
              <p className="font-medium text-violet-700 dark:text-violet-400">AI Agent 数据闭环</p>
              <p className="text-muted-foreground mt-1">
                你配置的 API Key 仅在 /chat 中使用，存储在 Supabase Auth user_metadata 中（加密传输）。
                管理员可在 /admin/models 配置全局默认和 API Key。个人 Key 优先级高于全局。
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50">
          <CardContent className="py-4 flex items-start gap-3">
            <Shield className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
            <div className="text-sm">
              <p className="font-medium">支持的模型提供商</p>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> OpenAI (GPT-4o / GPT-3.5)
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> DeepSeek (Chat / Reasoner)
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-500" /> MiniMax (ABAB6.5s)
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-500" /> Anthropic (Claude 3.5)
                </div>
                <div className="flex items-center gap-2 text-muted-foreground col-span-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-gray-500" /> 自定义 OpenAI 兼容端点
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
