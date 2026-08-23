import { notFound } from "next/navigation";
import { getNewsSafe } from "@/lib/supabase/data-service";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import type { Metadata } from "next";
import { recordNewsView } from "@/lib/supabase/server-actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const items = await getNewsSafe();
  const item = items.find((n) => n.id === slug);
  return { title: item?.title || "资讯详情", description: item?.summary };
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const items = await getNewsSafe();
  const item = items.find((n) => n.id === slug);
  if (!item) notFound();

  await recordNewsView(item.id);

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <Link href="/news" className="text-sm text-muted-foreground hover:text-primary mb-4 inline-block">
        ← 返回资讯列表
      </Link>
      <div className="flex items-center gap-2 mb-4">
        <Badge variant="outline">{item.category}</Badge>
        <span className="text-xs text-muted-foreground">{item.date} · {item.source}</span>
      </div>
      <h1 className="text-3xl font-bold mb-6">{item.title}</h1>
      <div className="prose prose-neutral max-w-none">
        <p className="text-muted-foreground leading-relaxed">{item.summary}</p>
        <Separator className="my-8" />
        <Card>
          <CardContent className="pt-4 text-sm text-muted-foreground">
            <p>完整内容加载中... 登录后可查看完整文章。</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
