import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ApproveRejectForm } from "./form";
import { ArrowLeft, ExternalLink, Sparkles } from "lucide-react";
export async function generateStaticParams() { return [{ id: 'placeholder' }]; }
export const dynamic = "force-dynamic";

const targetLabel: Record<string, string> = {
  product: "产品",
  news: "资讯",
  community: "社区",
  radar: "雷达",
  event: "赛事",
  tool: "工具",
  venue: "场地",
};

export default async function ReviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = getAdminClient();
  if (!admin) return null;

  // Step 1: fetch review_queue row
  const { data: queueRow } = await admin
    .from("review_queue")
    .select("id,target_type,status,created_at,extracted_item_id")
    .eq("id", id)
    .maybeSingle();
  if (!queueRow) notFound();

  // Step 2: fetch extracted_item
  const { data: itemRow } = await admin
    .from("extracted_items")
    .select("id,url,title,summary,excerpt,image,source_id,author,published_at,truncated,raw_text,created_at")
    .eq("id", queueRow.extracted_item_id)
    .maybeSingle();

  // Step 3: fetch data_source name
  let sourceName: string | null = null;
  if (itemRow?.source_id) {
    const { data: dsRow } = await admin
      .from("data_sources")
      .select("name,kind")
      .eq("id", itemRow.source_id)
      .maybeSingle();
    sourceName = dsRow?.name ?? null;
  }

  const ei = itemRow as Record<string, React.ReactNode> | null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm"><Link href="/admin/review"><ArrowLeft className="h-4 w-4 mr-1"/>返回队列</Link></Button>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="outline">{targetLabel[queueRow.target_type] ?? queueRow.target_type}</Badge>
          <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI 提取</Badge>
          {sourceName && <Badge variant="outline" className="font-mono text-xs">{sourceName}</Badge>}
        </div>
        <h1 className="text-2xl font-bold tracking-tight">{ei?.title}</h1>
        <p className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
          <span className="font-mono truncate max-w-xl">{ei?.url}</span>
          {ei?.url && <a href={ei.url as string} target="_blank" rel="noreferrer" className="text-primary inline-flex items-center gap-1"><ExternalLink className="h-3 w-3"/></a>}
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-4">
          <Card>
            <CardHeader><CardTitle>摘要</CardTitle></CardHeader>
            <CardContent className="prose prose-sm dark:prose-invert max-w-none">
              <p>{ei?.summary || "（无摘要）"}</p>
              {ei?.excerpt && (
                <>
                  <Separator className="my-4" />
                  <p className="text-xs text-muted-foreground">Excerpt ({(ei.excerpt as string).length} 字符)</p>
                  <blockquote className="border-l-2 pl-3 text-sm">{ei.excerpt as string}</blockquote>
                </>
              )}
            </CardContent>
          </Card>
          {ei?.image && (
            <Card>
              <CardHeader><CardTitle>封面</CardTitle></CardHeader>
              <CardContent><img src={ei.image as string} alt="" className="rounded max-h-64 object-cover"/></CardContent>
            </Card>
          )}
          {ei?.raw_text && (
            <Card>
              <CardHeader><CardTitle>原始文本（已截断）</CardTitle><CardDescription>{(ei.raw_text as string).length} 字符</CardDescription></CardHeader>
              <CardContent><pre className="whitespace-pre-wrap text-xs font-mono">{ei.raw_text as string}</pre></CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>操作</CardTitle></CardHeader>
            <CardContent>
              <ApproveRejectForm queueId={queueRow.id} targetType={queueRow.target_type} extractedId={ei?.id as string} defaults={{ title: ei?.title as string, summary: ei?.summary as string, image: ei?.image as string }} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>元数据</CardTitle></CardHeader>
            <CardContent className="text-xs space-y-1.5 text-muted-foreground">
              <p><span className="font-medium">Item ID:</span> <span className="font-mono">{ei?.id as string}</span></p>
              <p><span className="font-medium">Source ID:</span> <span className="font-mono">{ei?.source_id as string}</span></p>
              <p><span className="font-medium">Author:</span> {ei?.author || "—"}</p>
              <p><span className="font-medium">Published:</span> {ei?.published_at ? new Date(ei.published_at as string).toLocaleString("zh-CN") : "—"}</p>
              <p><span className="font-medium">Truncated:</span> {ei?.truncated ? "Yes" : "No"}</p>
              <p><span className="font-medium">Created:</span> {new Date(ei?.created_at as string).toLocaleString("zh-CN")}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
