import { getCommunitiesSafe, getProductsSafe, getNewsSafe, getAllRadarIssuesSafe } from "@/lib/supabase/data-service";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, MapPin, Users, Shield, Rocket, Newspaper, Radar, Sparkles, BarChart3 } from "lucide-react";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "数据统计",
  description: "OPC Group 平台核心数据统计",
};

export default async function DataPage() {
  const [communities, products, newsItems, radarIssues] = await Promise.all([
    getCommunitiesSafe(),
    getProductsSafe(),
    getNewsSafe(),
    getAllRadarIssuesSafe(),
  ]);

  const communityCount = communities.length;
  const cityCount = new Set(communities.map((c) => c.city)).size;
  const totalTenants = communities.reduce((sum, c) => sum + (c.tenants || 0), 0);
  const totalCapacity = communities.reduce((sum, c) => sum + (c.capacity || 0), 0);
  const verifiedCount = communities.filter((c) => c.verified).length;
  const aiCommunities = communities.filter((c) => c.ai_extracted).length;
  const aiProducts = products.filter((p) => p.ai_extracted).length;
  const aiNews = newsItems.filter((n) => n.ai_extracted).length;

  const metrics = [
    { icon: Building2, label: "OPC 社区", value: communityCount, sub: `覆盖 ${cityCount} 城市`, color: "from-violet-500 to-purple-600" },
    { icon: Rocket, label: "入驻产品", value: products.length, sub: `${aiProducts} AI 提取`, color: "from-cyan-500 to-blue-600" },
    { icon: Newspaper, label: "资讯条目", value: newsItems.length, sub: `${aiNews} AI 提取`, color: "from-emerald-500 to-green-600" },
    { icon: Radar, label: "雷达刊期", value: radarIssues.length, sub: "每周行业周报", color: "from-orange-500 to-red-600" },
    { icon: Users, label: "入驻创业者", value: totalTenants, sub: `总容量 ${totalCapacity}`, color: "from-pink-500 to-rose-600" },
    { icon: Shield, label: "认证社区", value: verifiedCount, sub: `${Math.round((verifiedCount / communityCount) * 100)}% 认证率`, color: "from-amber-500 to-yellow-600" },
    { icon: MapPin, label: "覆盖城市", value: cityCount, sub: "全国主要城市", color: "from-teal-500 to-cyan-600" },
    { icon: Sparkles, label: "AI 采集", value: aiCommunities + aiProducts + aiNews, sub: "Agent 自动发现", color: "from-fuchsia-500 to-pink-600" },
  ];

  // City distribution
  const cityDist = new Map<string, number>();
  for (const c of communities) {
    const _city = c.city ?? "未知";
    cityDist.set(_city, (cityDist.get(_city) || 0) + 1);
  }
  const topCities = Array.from(cityDist.entries())
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  // Tag distribution
  const tagDist = new Map<string, number>();
  for (const c of communities) {
    for (const t of c.tags || []) {
      tagDist.set(t, (tagDist.get(t) || 0) + 1);
    }
  }
  const topTags = Array.from(tagDist.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  // Product categories
  const productCatDist = new Map<string, number>();
  for (const p of products) {
    if (p.category) productCatDist.set(p.category, (productCatDist.get(p.category) || 0) + 1);
  }
  const topProductCats = Array.from(productCatDist.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  // News categories
  const newsCatDist = new Map<string, number>();
  for (const n of newsItems) {
    if (n.category) newsCatDist.set(n.category, (newsCatDist.get(n.category) || 0) + 1);
  }
  const topNewsCats = Array.from(newsCatDist.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-2">
        <BarChart3 className="h-8 w-8 text-primary"/>
        <h1 className="text-3xl font-bold">数据统计</h1>
      </div>
      <p className="text-muted-foreground mb-8">OPC Group 平台核心数据一览</p>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
        {metrics.map((m) => (
          <Card key={m.label} className="hover:shadow-md transition-shadow overflow-hidden">
            <div className={`h-1 bg-gradient-to-r ${m.color}`} />
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-1">
                <m.icon className="h-4 w-4 text-muted-foreground"/>
                <div className="text-sm text-muted-foreground">{m.label}</div>
              </div>
              <div className="text-2xl font-bold">{m.value}</div>
              <div className="text-xs text-muted-foreground mt-1">{m.sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
        {/* City Distribution */}
        <div>
          <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><MapPin className="h-5 w-5 text-primary"/>城市分布</h2>
          <Card>
            <CardContent className="pt-4">
              <div className="space-y-3">
                {topCities.map((c) => {
                  const max = topCities[0].count;
                  const pct = (c.count / max) * 100;
                  return (
                    <div key={c.city} className="flex items-center gap-3">
                      <span className="w-16 text-sm font-medium">{c.city}</span>
                      <div className="flex-1 bg-muted rounded-full h-6 overflow-hidden">
                        <div className="bg-primary h-full rounded-full flex items-center justify-end pr-2" style={{ width: `${pct}%` }}>
                          <span className="text-xs text-primary-foreground">{c.count}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tag Distribution */}
        <div>
          <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><Building2 className="h-5 w-5 text-primary"/>社区标签</h2>
          <Card>
            <CardContent className="pt-4">
              <div className="space-y-3">
                {topTags.map(([tag, count]) => {
                  const max = topTags[0][1];
                  const pct = (count / max) * 100;
                  return (
                    <div key={tag} className="flex items-center gap-3">
                      <span className="w-20 text-sm font-medium">{tag}</span>
                      <div className="flex-1 bg-muted rounded-full h-6 overflow-hidden">
                        <div className="bg-violet-500 h-full rounded-full flex items-center justify-end pr-2" style={{ width: `${pct}%` }}>
                          <span className="text-xs text-white">{count}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Product & News Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {topProductCats.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><Rocket className="h-5 w-5 text-primary"/>产品类别</h2>
            <Card>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {topProductCats.map(([cat, count]) => {
                    const max = topProductCats[0][1];
                    const pct = (count / max) * 100;
                    return (
                      <div key={cat} className="flex items-center gap-3">
                        <span className="w-20 text-sm font-medium">{cat}</span>
                        <div className="flex-1 bg-muted rounded-full h-6 overflow-hidden">
                          <div className="bg-cyan-500 h-full rounded-full flex items-center justify-end pr-2" style={{ width: `${pct}%` }}>
                            <span className="text-xs text-white">{count}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {topNewsCats.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><Newspaper className="h-5 w-5 text-primary"/>资讯类别</h2>
            <Card>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {topNewsCats.map(([cat, count]) => {
                    const max = topNewsCats[0][1];
                    const pct = (count / max) * 100;
                    return (
                      <div key={cat} className="flex items-center gap-3">
                        <span className="w-20 text-sm font-medium">{cat}</span>
                        <div className="flex-1 bg-muted rounded-full h-6 overflow-hidden">
                          <div className="bg-emerald-500 h-full rounded-full flex items-center justify-end pr-2" style={{ width: `${pct}%` }}>
                            <span className="text-xs text-white">{count}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
