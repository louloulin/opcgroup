import { getAdminClient } from "@/lib/supabase/admin";
import { requireUser, AuthError } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Settings, Bot, Database, Cpu, Globe, Sparkles, FileText, ExternalLink } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

async function loadStats() {
  const admin = getAdminClient();
  if (!admin) return null;
  const [users, extItems, queuePending, queueApproved, sources, models, runs] = await Promise.all([
    admin.from("users").select("id", { count: "exact", head: true }),
    admin.from("extracted_items").select("id", { count: "exact", head: true }),
    admin.from("review_queue").select("id", { count: "exact", head: true }).eq("status", "pending"),
    admin.from("review_queue").select("id", { count: "exact", head: true }).eq("status", "approved"),
    admin.from("data_sources").select("id", { count: "exact", head: true }),
    admin.from("ai_models").select("id", { count: "exact", head: true }),
    admin.from("agent_runs").select("id", { count: "exact", head: true }),
  ]);
  return {
    users: users.count ?? 0,
    extractedItems: extItems.count ?? 0,
    queuePending: queuePending.count ?? 0,
    queueApproved: queueApproved.count ?? 0,
    sources: sources.count ?? 0,
    models: models.count ?? 0,
    runs: runs.count ?? 0,
  };
}

export default async function AdminSettingsPage() {
  try {
    await requireUser("admin");
  } catch (e) {
    if (e instanceof AuthError) redirect("/admin/login");
    throw e;
  }

  const stats = await loadStats();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Settings className="h-7 w-7" />系统设置</h1>
        <p className="text-muted-foreground mt-1">平台状态总览与配置入口</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="账号" value={stats.users} icon={<Globe className="h-4 w-4" />} href="/admin/users" />
          <Stat label="待审核" value={stats.queuePending} accent={stats.queuePending > 0 ? "warning" : "default"} icon={<Sparkles className="h-4 w-4" />} href="/admin/review" />
          <Stat label="已发布" value={stats.queueApproved} icon={<FileText className="h-4 w-4" />} />
          <Stat label="AI 模型" value={stats.models} icon={<Cpu className="h-4 w-4" />} href="/admin/models" />
          <Stat label="数据源" value={stats.sources} icon={<Database className="h-4 w-4" />} href="/admin/sources" />
          <Stat label="Agent 运行" value={stats.runs} icon={<Bot className="h-4 w-4" />} />
          <Stat label="提取项" value={stats.extractedItems} icon={<FileText className="h-4 w-4" />} />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>环境配置</CardTitle>
          <CardDescription>部署时在 <code className="bg-muted px-1 rounded text-xs">.env.local</code> 中设置</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm">
            <EnvItem name="NEXT_PUBLIC_SUPABASE_URL" desc="Supabase 项目 URL" required />
            <EnvItem name="NEXT_PUBLIC_SUPABASE_ANON_KEY" desc="浏览器端 anon key" required />
            <EnvItem name="SUPABASE_SERVICE_ROLE_KEY" desc="服务端 admin 权限" required />
            <EnvItem name="SUPABASE_JWT_SECRET" desc="JWT 签发" required />
            <EnvItem name="DEEPSEEK_API_KEY" desc="DeepSeek LLM" />
            <EnvItem name="MINIMAX_API_KEY" desc="MiniMax LLM" />
            <EnvItem name="OPENAI_API_KEY" desc="OpenAI LLM" />
            <EnvItem name="ANTHROPIC_API_KEY" desc="Anthropic Claude" />
            <EnvItem name="CRON_SECRET" desc="定时任务调用 /api/crawl 的密钥" />
            <EnvItem name="LLM_PROVIDER" desc="Mastra agents 默认 provider (openai/deepseek/anthropic/minimax)" />
            <EnvItem name="LLM_MODEL" desc="Mastra agents 默认模型" />
            <EnvItem name="LLM_BASE_URL" desc="自定义 base URL（OpenAI 兼容）" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>面向 AI Agent</CardTitle>
          <CardDescription>本平台对其他智能体开放</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Link href="/agents" className="text-primary hover:underline inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" />/agents · 索引 + JSON-LD</Link>
          <Link href="/agents/manifest.json" className="block text-primary hover:underline inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" />/agents/manifest.json</Link>
          <Link href="/agents/llms.txt" className="block text-primary hover:underline inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" />/agents/llms.txt</Link>
          <Link href="/api/crawl" className="block text-primary hover:underline inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" />/api/crawl · 实时抓取</Link>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, accent, icon, href }: { label: string; value: number; accent?: "warning" | "default"; icon?: React.ReactNode; href?: string }) {
  const body = (
    <Card className={accent === "warning" && value > 0 ? "border-amber-500/40 bg-amber-500/5" : ""}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value.toLocaleString()}</div>
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function EnvItem({ name, desc, required }: { name: string; desc: string; required?: boolean }) {
  return (
    <div className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/30 transition">
      <code className="text-xs font-mono bg-muted px-2 py-1 rounded shrink-0">{name}</code>
      <span className="text-muted-foreground text-xs flex-1">{desc}</span>
      {required && <Badge variant="outline" className="text-[10px]">必需</Badge>}
    </div>
  );
}
