import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Briefcase, ShoppingBag, Wallet, Star, TrendingUp, Users } from "lucide-react";
import Link from "next/link";

import type { Metadata } from "next";
import { apiFetchJson } from "@/lib/api";
import { listMarketplaceListingsSafe as _fallback } from "@/lib/supabase/data-service";
import { getAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "OPC Dashboard · 商家后台",
  description: "One Person Company 商家后台：订单、资金、评价、客户一站式管理",
};

type Stats = {
  openListings: number;
  activeOrders: number;
  escrowHeld: number;
  avgRating: number;
  ratingCount: number;
  totalRevenue: number;
  followers: number;
};

async function fetchStats(): Promise<Stats> {
  // 直连 Supabase（生产 /api/v1/marketplace/* 当前 404）：Web 与 App 共享同一份数据
  // 用户的 open listings 走 user_id 过滤（这里先不实现，等 auth 接入后）
  const listings = await _fallback({ status: "open", limit: 100 });

  // avgRating: real aggregate from marketplace_reviews — never hardcoded
  // (audit 3.5). Falls back to 0 (UI shows "—") when table is empty or
  // admin client unavailable.
  const admin = getAdminClient();
  let avgRating = 0;
  let ratingCount = 0;
  if (admin) {
    const { data } = await admin
      .from("marketplace_reviews" as never)
      .select("rating" as never)
      .limit(1000 as never);
    if (Array.isArray(data) && data.length > 0) {
      const ratings = (data as Array<{ rating: number }>).map((r) => r.rating);
      ratingCount = ratings.length;
      avgRating = ratings.reduce((s, r) => s + r, 0) / ratings.length;
    }
  }

  return {
    openListings: listings.length,
    activeOrders: 0,
    escrowHeld: 0,
    avgRating,
    ratingCount,
    totalRevenue: 0,
    followers: 0,
  };
}

function yuan(cents: number): string {
  return `¥${(cents / 100).toLocaleString()}`;
}

export default async function DashboardPage() {
  const stats = await fetchStats();

  return (
    <div className="container mx-auto px-4 py-6 sm:py-8">
      <div className="flex items-center gap-2 mb-2">
        <Briefcase className="h-6 w-6 text-primary" />
        <h1 className="text-2xl sm:text-3xl font-bold">OPC Dashboard</h1>
        <Badge variant="secondary">商家后台</Badge>
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        One Person Company 的一站式管理：发布、订单、资金、评价、客户
      </p>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 mb-6">
        <StatCard icon={<TrendingUp className="h-4 w-4" />} label="在售发布" value={stats.openListings.toString()} />
        <StatCard icon={<ShoppingBag className="h-4 w-4" />} label="进行中订单" value={stats.activeOrders.toString()} />
        <StatCard icon={<Wallet className="h-4 w-4" />} label="托管中资金" value={yuan(stats.escrowHeld)} highlight />
        <StatCard icon={<Star className="h-4 w-4" />} label={stats.ratingCount > 0 ? `平均评分 · ${stats.ratingCount} 条` : "平均评分"} value={stats.avgRating > 0 ? `${stats.avgRating.toFixed(1)} ⭐` : "—"} />
        <StatCard icon={<TrendingUp className="h-4 w-4" />} label="累计收入" value={yuan(stats.totalRevenue)} />
        <StatCard icon={<Users className="h-4 w-4" />} label="关注者" value={stats.followers.toString()} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">快速操作</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button asChild className="w-full justify-start">
              <Link href="/marketplace/new">
                <Briefcase className="h-4 w-4 mr-2" /> 发布新需求 / 服务
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/marketplace/orders">
                <ShoppingBag className="h-4 w-4 mr-2" /> 查看我的订单
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/community/new">
                <Users className="h-4 w-4 mr-2" /> 发布社区笔记
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">赋能服务（W14 上线）</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>🛡️ 资质审核 · 商家身份认证</p>
            <p>💳 资金托管 · 第三方支付接入</p>
            <p>📜 发票税务 · 一键开具</p>
            <p>🌐 品牌出海 · 多语言站点</p>
            <p>📚 AI 培训课程 · 一对一咨询</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
          {icon} {label}
        </div>
        <div className={`text-xl sm:text-2xl font-bold ${highlight ? "text-primary" : ""}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
