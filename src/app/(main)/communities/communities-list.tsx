// Auto-extracted: server-side metadata + Suspense wrapper moved to page.tsx
"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AIBadge } from "@/components/ui/ai-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { Database } from "@/lib/database.types";
type Community = Database["public"]["Tables"]["communities"]["Row"];

function CommunitiesPageInner() {
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);

  const urlCity = searchParams?.get("city") || null;
  const [pickedCity, setPickedCity] = useState<string | null>(null);
  // URL param wins over user-picked filter
  const selectedCity = urlCity ?? pickedCity;

  useEffect(() => {
    apiFetch("/api/communities")
      .then((r) => r.json())
      .then((j) => setCommunities(j.data || []))
      .catch(() => setCommunities([]))
      .finally(() => setLoading(false));
  }, []);

  const cities = useMemo(
    () => [...new Set(communities.map((c) => (c.city ?? '')))].sort(),
    [communities]
  );
  const allTags = useMemo(
    () => [...new Set(communities.flatMap((c) => c.tags || []))].sort(),
    [communities]
  );

  const filteredCommunities = useMemo(() => {
    return communities.filter((c) => {
      const matchesSearch =
        !searchQuery ||
        c.name.includes(searchQuery) ||
        (c.city ?? '').includes(searchQuery) ||
        (c.description ?? '').includes(searchQuery) ||
        (c.tags || []).some((t) => t.includes(searchQuery));
      const matchesCity = !selectedCity || c.city === selectedCity;
      const matchesTags =
        selectedTags.size === 0 ||
        (c.tags || []).some((t) => selectedTags.has(t));
      return matchesSearch && matchesCity && matchesTags;
    });
  }, [searchQuery, selectedCity, selectedTags, communities]);

  const toggleCity = (city: string) => {
    setPickedCity((prev) => (prev === city ? null : city));
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      next.has(tag) ? next.delete(tag) : next.add(tag);
      return next;
    });
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">OPC 社区</h1>
      <p className="text-muted-foreground mb-6">
        收录全国 {communities.length}+ 个 OPC 社区，人工核实 + 创业者共创
      </p>

      <div className="flex items-center gap-3 mb-4">
        <Input
          placeholder="搜索社区名称、城市或类型..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-sm"
        />
        {searchQuery && (
          <Button variant="ghost" size="sm" onClick={() => setSearchQuery("")} className="text-muted-foreground shrink-0">
            清除
          </Button>
        )}
        <span className="text-sm text-muted-foreground ml-auto shrink-0">
          {loading ? "加载中..." : `${filteredCommunities.length} 个社区`}
        </span>
      </div>

      {communities.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2 mb-3">
            {cities.map((city) => (
              <Badge
                key={city}
                variant={selectedCity === city ? "default" : "outline"}
                className="cursor-pointer transition-colors"
                onClick={() => toggleCity(city)}
              >
                {city}
              </Badge>
            ))}
            {selectedCity && (
              <Badge variant="secondary" className="cursor-pointer" onClick={() => setPickedCity(null)}>
                清除城市 ✕
              </Badge>
            )}
          </div>

          {/* Resource type filter — opcquan.com style */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-xs text-muted-foreground mr-1">资源：</span>
            {["办公空间", "算力资源", "商机对接", "资金支持", "安居保障"].map((resource) => {
              const isActive = selectedTags.has(resource);
              return (
                <Badge
                  key={resource}
                  variant={isActive ? "default" : "outline"}
                  className="cursor-pointer transition-colors text-xs"
                  onClick={() => toggleTag(resource)}
                >
                  {resource}
                </Badge>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 mb-8">
            {allTags.map((tag) => (
              <Badge
                key={tag}
                variant={selectedTags.has(tag) ? "default" : "outline"}
                className="cursor-pointer transition-colors"
                onClick={() => toggleTag(tag)}
              >
                {tag}
              </Badge>
            ))}
            {selectedTags.size > 0 && (
              <Badge variant="secondary" className="cursor-pointer" onClick={() => setSelectedTags(new Set())}>
                清除类型 ✕
              </Badge>
            )}
          </div>
        </>
      )}

      {filteredCommunities.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCommunities.map((c) => (
            <Card key={c.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm truncate">{c.name}</CardTitle>
                  {c.verified && <Badge variant="default" className="text-xs">已认证</Badge>}
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{c.description}</p>
                <div className="flex flex-wrap gap-1 mb-3">
                  {(c.tags || []).slice(0, 2).map((t) => (
                    <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>📍 {c.city}</span>
                  <span>{c.price}</span>
                </div>
                <Button variant="outline" size="sm" className="w-full mt-3" asChild>
                  <Link href={`/communities/${c.id}`}>查看详情</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !loading ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg mb-2">没有找到匹配的社区</p>
          <p className="text-sm">试试调整搜索条件或清除筛选</p>
        </div>
      ) : null}
    </div>
  );
}
export default function CommunitiesPage() {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-8">加载中...</div>}>
      <CommunitiesPageInner />
    </Suspense>
  );
}
