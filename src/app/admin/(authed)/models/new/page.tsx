import { NewModelForm } from "./form";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-static";

export default function NewModelPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <Link href="/admin/models" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4"/>返回模型列表</Link>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">新增 AI 模型</h1>
        <p className="text-muted-foreground mt-1">支持 OpenAI / Anthropic / DeepSeek / MiniMax / 自定义 OpenAI-compatible 端点</p>
      </div>
      <NewModelForm />
    </div>
  );
}
