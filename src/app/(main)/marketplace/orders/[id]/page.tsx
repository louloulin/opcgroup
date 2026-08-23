import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Wallet, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { getMarketplaceOrderByIdSafe as _fallbackOrder } from "@/lib/supabase/data-service";

type Order = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  agent_id: string | null;
  amount_cents: number;
  currency: string;
  platform_fee_cents: number;
  status: string;
  delivery_url: string | null;
  notes: string | null;
  created_at: string;
  completed_at: string | null;
};
type Escrow = {
  id: string;
  amount_cents: number;
  currency: string;
  status: string;
  held_at: string;
  released_at: string | null;
};
type Review = {
  id: string;
  rating: number;
  body: string | null;
  created_at: string;
};

async function fetchOrder(id: string): Promise<{ order: Order; escrow: Escrow | null; review: Review | null } | null> {
  // Web 走 Vercel 同源 /api/v1/marketplace/orders/[id]；
  // App 走 opc.lumosai.cc/api/v1/marketplace/orders/[id]；API 不通时回退 Supabase 直连。
  type ApiResp = { order: Order; escrow?: Escrow | null; review?: Review | null };
  try {
    const res = await apiFetch(`/api/v1/marketplace/orders/${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = (await res.json()) as ApiResp;
      if (data?.order) return { order: data.order, escrow: data.escrow ?? null, review: data.review ?? null };
    }
  } catch {
    // fall through
  }
  const fb = await _fallbackOrder(id);
  if (!fb) return null;
  return { order: fb as unknown as Order, escrow: null, review: null };
}

function yuan(cents: number, currency: string): string {
  if (currency === "CNY") return `¥${(cents / 100).toLocaleString()}`;
  return `${currency} ${(cents / 100).toLocaleString()}`;
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await fetchOrder(id);

  if (!data) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-2">未找到该订单</h1>
        <Button asChild><Link href="/marketplace/orders">返回订单列表</Link></Button>
      </div>
    );
  }

  const { order, escrow, review } = data;

  return (
    <div className="container mx-auto px-4 py-6 sm:py-8 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/marketplace/orders">
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回订单
        </Link>
      </Button>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base font-mono">订单 #{order.id.slice(0, 8)}</CardTitle>
              <Badge>{order.status}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row label="买家" value={order.buyer_id} />
            <Row label="卖家" value={order.seller_id} />
            {order.agent_id && <Row label="Agent" value={order.agent_id} />}
            <Row label="金额" value={yuan(order.amount_cents, order.currency)} highlight />
            <Row label="平台抽佣" value={yuan(order.platform_fee_cents, order.currency)} />
            <Row label="创建时间" value={new Date(order.created_at).toLocaleString("zh-CN")} />
            {order.completed_at && (
              <Row label="完成时间" value={new Date(order.completed_at).toLocaleString("zh-CN")} />
            )}
          </CardContent>
        </Card>

        {escrow && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Wallet className="h-4 w-4" /> 资金托管
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="托管金额" value={yuan(escrow.amount_cents, escrow.currency)} highlight />
              <Row label="托管状态" value={escrow.status} />
              <Row label="托管时间" value={new Date(escrow.held_at).toLocaleString("zh-CN")} />
              {escrow.released_at && (
                <Row label="释放时间" value={new Date(escrow.released_at).toLocaleString("zh-CN")} />
              )}
              {escrow.status === "released" && (
                <div className="flex items-center gap-2 text-green-600 text-xs mt-2">
                  <CheckCircle2 className="h-4 w-4" /> 资金已释放给卖家
                </div>
              )}
              {escrow.status === "refunded" && (
                <div className="flex items-center gap-2 text-orange-600 text-xs mt-2">
                  <AlertCircle className="h-4 w-4" /> 资金已退还买家
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {order.delivery_url && (
          <Card>
            <CardHeader><CardTitle className="text-base">交付物</CardTitle></CardHeader>
            <CardContent>
              <a href={order.delivery_url} className="text-primary underline text-sm break-all">
                {order.delivery_url}
              </a>
            </CardContent>
          </Card>
        )}

        {review && (
          <Card>
            <CardHeader><CardTitle className="text-base">评价 ⭐ {review.rating}/5</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm">{review.body ?? "(无文字评价)"}</p>
              <p className="text-xs text-muted-foreground mt-2">{new Date(review.created_at).toLocaleString("zh-CN")}</p>
            </CardContent>
          </Card>
        )}

        {!review && order.status === "completed" && (
          <Card>
            <CardHeader><CardTitle className="text-base">提交评价</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">订单已完成，提交你的评价以帮助社区</p>
              <Button className="mt-2" asChild>
                <Link href={`/marketplace/orders/${order.id}/review`}>去评价</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className={highlight ? "font-bold text-primary" : ""}>{value}</span>
    </div>
  );
}
