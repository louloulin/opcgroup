import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAdminClient } from "@/lib/supabase/admin";
import { EditModelForm, type EditableModel } from "./form";
export async function generateStaticParams() { return [{ id: 'placeholder' }]; }
export const dynamic = "force-dynamic";

async function loadModel(id: string): Promise<EditableModel | null> {
  const admin = getAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("ai_models")
    .select("id,label,provider,model_name,base_url,api_key,max_tokens,temperature,enabled,is_default,last_error")
    .eq("id", id)
    .maybeSingle();
  return (data as EditableModel | null) ?? null;
}

export default async function EditModelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const model = await loadModel(id);
  if (!model) notFound();
  return (
    <div className="space-y-6 max-w-2xl">
      <Link href="/admin/models" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4"/>返回模型列表
      </Link>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">编辑 AI 模型</h1>
        <p className="text-muted-foreground mt-1">
          修改 {model.label}（{model.provider} / {model.model_name}）的配置；保存后立即对 Mastra agent 与 orchestrator 生效
        </p>
      </div>
      <EditModelForm initial={model} />
    </div>
  );
}
