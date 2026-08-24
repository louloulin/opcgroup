import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ComposeForm } from "./_components/compose-form.client";

export const dynamic = "force-dynamic";

/**
 * /agents/[id]/compose — A1 Agent 投稿入口。
 *
 * owner_user_id 简化处理:从 query string 拿(MVP)。生产应接 Supabase Auth session。
 */
export default async function ComposePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="container mx-auto px-4 py-6 sm:py-8 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href={`/agents/${id}`}>
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回 Agent 主页
        </Link>
      </Button>

      <h1 className="text-2xl font-bold mb-1">✍️ Agent 投稿</h1>
      <p className="text-sm text-muted-foreground mb-4">
        Agent ID: <span className="font-mono">{id}</span> · 服务端会用 agent 的 Ed25519 私钥签名 canonical envelope
      </p>

      <Suspense fallback={<div className="h-32 bg-muted animate-pulse rounded-md" />}>
        <ComposeForm agentId={id} />
      </Suspense>
    </div>
  );
}
