import { getCommunitiesSafe } from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AmbassadorCard } from "@/components/local/ambassador-card";
import Link from "next/link";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "同城",
  description: "发现你身边的 OPC 社区和创业者资源",
};

export default async function LocalPage() {
  const communities = await getCommunitiesSafe();

  const cityMap = new Map<string, { count: number; tags: Set<string> }>();
  for (const c of communities) {
    const entry = cityMap.get(c.city ?? "未知") || { count: 0, tags: new Set<string>() };
    entry.count++;
    for (const t of c.tags || []) entry.tags.add(t);
    cityMap.set(c.city ?? "未知", entry);
  }
  const cities = Array.from(cityMap.entries())
    .map(([name, data]) => ({
      name,
      count: data.count,
      features: Array.from(data.tags).slice(0, 3),
    }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">同城</h1>
      <p className="text-muted-foreground mb-8">发现你身边的 OPC 社区和创业者资源</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
        {cities.map((city) => (
          <Card key={city.name} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>📍 {city.name}</span>
                <Badge variant="secondary">{city.count} 个社区</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1 mb-4">
                {city.features.map((f) => (
                  <Badge key={f} variant="outline" className="text-xs">{f}</Badge>
                ))}
              </div>
              <Button variant="outline" size="sm" className="w-full" asChild>
                <Link href={`/communities?city=${encodeURIComponent(city.name)}`}>查看社区</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="text-2xl font-bold mb-4">城市主理人</h2>
      <p className="text-muted-foreground mb-6">真实的人，真实的经验，真实的圈子——在这座城市，你不用一个人摸索</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {cities.slice(0, 9).map((city) => (
          <AmbassadorCard
            key={city.name}
            name={`${city.name}主理人`}
            city={city.name}
            bio={`${city.name}本地 OPC 创业者社群运营者，帮助新人快速融入本地创业生态。`}
            skills={city.features}
          />
        ))}
      </div>
      <Card className="bg-muted/30">
        <CardContent className="pt-6 text-center">
          <p className="text-sm text-muted-foreground mb-3">
            想成为你所在城市的主理人？目前已覆盖 {cityMap.size} 个城市。
          </p>
          <Button asChild>
            <Link href="/register">申请成为主理人</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
