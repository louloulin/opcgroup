import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import Link from "next/link";
import type { Metadata } from "next";
import { getCommunityByIdSafe, getCommunitiesSafe } from "@/lib/supabase/data-service";
import { recordCommunityView } from "@/lib/supabase/server-actions";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const community = await getCommunityByIdSafe(slug);
  if (!community) return { title: "社区未找到" };
  return { title: community.name, description: community.description };
}

export default async function CommunityDetailPage({ params }: Props) {
  const { slug } = await params;
  const community = await getCommunityByIdSafe(slug);
  if (!community) notFound();

  await recordCommunityView(community.id);

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Button variant="ghost" size="sm" className="mb-4" asChild>
        <Link href="/communities">← 返回社区列表</Link>
      </Button>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            {community.verified && <Badge>已认证</Badge>}
            <span className="text-sm text-muted-foreground">{community.established}</span>
          </div>
          <h1 className="font-heading text-2xl leading-snug font-medium">{community.name}</h1>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-muted-foreground leading-relaxed">{community.description}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">城市</span>
              <p className="font-medium">{community.city} · {community.province}</p>
            </div>
            <div>
              <span className="text-muted-foreground">价格</span>
              <p className="font-medium">{community.price}</p>
            </div>
            <div>
              <span className="text-muted-foreground">容量</span>
              <p className="font-medium">{(community.capacity ?? 0)} 人 · 已入驻 {community.tenants} 人</p>
            </div>
            <div>
              <span className="text-muted-foreground">入驻率</span>
              <p className="font-medium">
                {(community.capacity ?? 0) > 0 ? Math.round(((community.tenants ?? 0) / (community.capacity ?? 1)) * 100) : 0}%
              </p>
            </div>
          </div>

          <div>
            <span className="text-sm text-muted-foreground">地址</span>
            <p className="text-sm">{community.address}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(community.tags || []).map((t: string) => (
              <Badge key={t} variant="outline">{t}</Badge>
            ))}
          </div>

          {('faq' in community && community.faq && (community.faq as Array<{q: string; a: string}>).length > 0) && (
            <div>
              <h2 className="text-lg font-semibold mb-3">常见问题</h2>
              <Accordion multiple defaultValue={[]} className="w-full">
                {(community.faq as Array<{q: string; a: string}>).map((item, i) => (
                  <AccordionItem key={i} value={`faq-${i}`}>
                    <AccordionTrigger className="text-sm">{item.q}</AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          )}

          <Button className="w-full sm:w-auto" asChild>
            <Link href="/register">申请入驻</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
