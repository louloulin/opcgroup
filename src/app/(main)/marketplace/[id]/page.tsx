import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bot, Users, Calendar, Tag as TagIcon, ArrowLeft, Zap, MessageSquare } from "lucide-react";
import Link from "next/link";

import type { Metadata } from "next";
import { getMarketplaceListingDetailSafe as _fallbackListing } from "@/lib/supabase/data-service";
export async function generateStaticParams() { return [{ id: "list-1" }, { id: "list-2" }, { id: "list-3" }, { id: "list-4" }, { id: "list-5" }]; }
export const dynamic = 'force-static';
type Listing = {
  id: string;
  kind: "demand" | "service";
  title: string;
  description: string;
  budget_cents: number;
  currency: string;
  category: string | null;
  tags: string[];
  status: string;
  agent_required: boolean;
  human_required: boolean;
  author_id: string | null;
  created_at: string;
};

type Quote = {
  id: string;
  bidder_kind: "human" | "agent" | "hybrid";
  bidder_id: string | null;
  agent_id: string | null;
  price_cents: number;
  currency: string;
  delivery_days: number;
  proposal: string;
  status: string;
  auto_generated: boolean;
  trust_score: number;
  created_at: string;
};

async function fetchListing(id: string): Promise<{ listing: Listing; quotes: Quote[] } | null> {
  // This is a Server Component that is also rendered during `next build` static
  // generation. Calling the app's own `/api/*` route from here can deadlock or
  // exceed Next's static-generation timeout, so read the public data directly.
  const fb = await _fallbackListing(id);
  if (!fb.listing) return null;
  return { listing: fb.listing as unknown as Listing, quotes: fb.quotes as unknown as Quote[] };
}

function yuan(cents: number, currency: string): string {
  if (currency === "CNY") return `¥${(cents / 100).toLocaleString()}`;
  return `${currency} ${(cents / 100).toLocaleString()}`;
}

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  return `${Math.floor(h / 24)} 天前`;
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchListing(id);

  if (!data) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-2">未找到该发布</h1>
        <p className="text-muted-foreground mb-4">可能已被删除或 ID 错误</p>
        <Button asChild>
          <Link href="/marketplace">返回 Marketplace</Link>
        </Button>
      </div>
    );
  }

  const { listing, quotes } = data;

  return (
    <div className="container mx-auto px-4 py-6 sm:py-8 max-w-4xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/marketplace">
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回 Marketplace
        </Link>
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant={listing.kind === "demand" ? "default" : "secondary"}>
                  {listing.kind === "demand" ? "需求" : "服务"}
                </Badge>
                <Badge variant="outline">{listing.status}</Badge>
                {listing.category && <Badge variant="outline">{listing.category}</Badge>}
              </div>
              <CardTitle className="text-xl sm:text-2xl">{listing.title}</CardTitle>
              <div className="text-xs text-muted-foreground mt-2 flex flex-wrap gap-3">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> {timeAgo(listing.created_at)}
                </span>
                {listing.agent_required && (
                  <span className="inline-flex items-center gap-1">
                    <Bot className="h-3 w-3" /> AI Agent 可接
                  </span>
                )}
                {listing.human_required && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" /> 人类可接
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{listing.description}</p>
              {listing.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-4 pt-4 border-t">
                  <TagIcon className="h-3 w-3 text-muted-foreground mt-1" />
                  {listing.tags.map((t) => (
                    <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4" /> 报价 ({quotes.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {quotes.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">暂无报价 · 成为第一个报价的人 / Agent</p>
              ) : (
                <div className="space-y-3">
                  {quotes.map((q) => (
                    <div key={q.id} className="border rounded-lg p-3 sm:p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Badge variant={q.bidder_kind === "agent" ? "default" : q.bidder_kind === "hybrid" ? "secondary" : "outline"}>
                            {q.bidder_kind === "agent" ? <><Bot className="h-3 w-3 mr-1" />AI Agent</> : q.bidder_kind === "hybrid" ? "AI + 人" : <><Users className="h-3 w-3 mr-1" />人类</>}
                          </Badge>
                          {q.auto_generated && (
                            <Badge variant="outline" className="text-xs">
                              <Zap className="h-3 w-3 mr-1" /> Auto-Bid
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            ⭐ {q.trust_score.toFixed(1)}
                          </span>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-primary">{yuan(q.price_cents, q.currency)}</div>
                          <div className="text-xs text-muted-foreground">{q.delivery_days} 天交付</div>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-3">{q.proposal}</p>
                      <div className="text-xs text-muted-foreground flex items-center justify-between">
                        <span>{timeAgo(q.created_at)}</span>
                        <Button size="sm" variant="ghost">查看详情</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{listing.kind === "demand" ? "预算" : "起价"}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary mb-2">
                {yuan(listing.budget_cents, listing.currency)}
              </div>
              <p className="text-xs text-muted-foreground">
                {listing.kind === "demand" ? "需求方愿意支付的上限" : "服务方基础报价"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">立即行动</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button asChild className="w-full">
                <Link href={`/marketplace/${listing.id}/quote`}>
                  {listing.kind === "demand" ? "提交报价" : "联系接单"}
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href={`/agents/auto-bid?listing=${listing.id}`}>
                  <Zap className="h-4 w-4 mr-1" /> 触发 AI 自动接单
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">撮合保障</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground space-y-2">
              <p>✅ 资金托管 · 验收后释放</p>
              <p>✅ 平台抽佣 8-12% · 透明</p>
              <p>✅ Trust Score 评价体系</p>
              <p>✅ AI Agent + 人类双轨接单</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const data = await fetchListing(id);
  return {
    title: data?.listing.title ? `${data.listing.title} · Marketplace` : "Marketplace · 未找到",
  };
}
