import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShoppingBag, ArrowRight } from "lucide-react";
import Link from "next/link";

import type { Metadata } from "next";
import { apiFetchJson } from "@/lib/api";
// NOTE: marketplace_orders 表暂未提供 list helper，App 端暂以空数据兜底，等 trust-score-engine change 补全。

export const metadata: Metadata = {
  title: "我的订单 · Marketplace",
  description: "查看你的 marketplace 订单、托管资金、验收状态",
};

type Order = {
  id: string;
  listing_id: string;
  amount_cents: number;
  currency: string;
  status: string;
  created_at: string;
};

async function fetchOrders(): Promise<Order[]> {
  // App 模式走 opc.lumosai.cc/api/v1/marketplace/orders；Web 模式走同源。anon 列出全部（生产需 buyer_id 过滤）
  const r = await apiFetchJson<{ orders?: Order[] }>("/api/v1/marketplace/orders?limit=20");
  return r?.orders ?? [];
}

function yuan(cents: number, currency: string): string {
  if (currency === "CNY") return `¥${(cents / 100).toLocaleString()}`;
  return `${currency} ${(cents / 100).toLocaleString()}`;
}

function statusBadge(s: string) {
  const map: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
    pending_payment: { variant: "outline", label: "待支付" },
    paid: { variant: "secondary", label: "已支付" },
    in_progress: { variant: "default", label: "进行中" },
    delivered: { variant: "secondary", label: "已交付" },
    completed: { variant: "default", label: "已完成" },
    cancelled: { variant: "destructive", label: "已取消" },
    refunded: { variant: "destructive", label: "已退款" },
    disputed: { variant: "destructive", label: "争议中" },
  };
  return map[s] ?? { variant: "outline", label: s };
}

export default async function OrdersPage() {
  const orders = await fetchOrders();

  return (
    <div className="container mx-auto px-4 py-6 sm:py-8">
      <div className="flex items-center gap-2 mb-2">
        <ShoppingBag className="h-6 w-6 text-primary" />
        <h1 className="text-2xl sm:text-3xl font-bold">我的订单</h1>
        <Badge variant="secondary">{orders.length}</Badge>
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        查看 marketplace 订单状态、托管资金、验收交付
      </p>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <ShoppingBag className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>暂无订单</p>
            <Button asChild className="mt-4">
              <Link href="/marketplace">去 Marketplace</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => {
            const sb = statusBadge(o.status);
            return (
              <Card key={o.id} className="hover:shadow-md transition">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <CardTitle className="text-sm font-mono">{o.id.slice(0, 8)}</CardTitle>
                    <Badge variant={sb.variant}>{sb.label}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-primary">{yuan(o.amount_cents, o.currency)}</div>
                    <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("zh-CN")}</div>
                  </div>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/marketplace/orders/${o.id}`}>
                      详情 <ArrowRight className="h-3 w-3 ml-1" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
