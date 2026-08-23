// Auto-extracted from page.tsx; client interactivity lives here.
"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { Database } from "@/lib/database.types";
type Community = Database["public"]["Tables"]["communities"]["Row"];
type Product = Database["public"]["Tables"]["products"]["Row"];
type NewsItem = Database["public"]["Tables"]["news"]["Row"];

type SearchResult = {
  type: "community" | "product" | "news";
  id: string;
  title: string;
  description: string;
  extra: string;
};
export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | SearchResult["type"]>("all");
  const [allData, setAllData] = useState<SearchResult[]>([]);
  const [loaded, setLoaded] = useState(false);
  const recordedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    apiFetch("/api/search-index")
      .then((r) => r.json())
      .then((j) => {
        const { communities = [], products = [], news = [] } = j.data || {};
        setAllData([
          ...(communities as Community[]).map((c) => ({
            type: "community" as const, id: c.id, title: c.name, description: c.description ?? "", extra: `${c.city} · ${c.price}`,
          })),
          ...(products as Product[]).map((p) => ({
            type: "product" as const, id: p.id, title: p.name, description: p.description, extra: `by ${p.author}`,
          })),
          ...(news as NewsItem[]).map((n) => ({
            type: "news" as const, id: n.id, title: n.title, description: n.summary ?? "", extra: n.category ?? "",
          })),
        ]);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const results = useMemo(() => {
    if (!query.trim()) return [] as SearchResult[];
    const q = query.toLowerCase();
    return allData.filter(
      (item) =>
        (typeFilter === "all" || item.type === typeFilter) &&
        (item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.extra.toLowerCase().includes(q)),
    );
  }, [query, allData, typeFilter]);

  const counts = useMemo(() => {
    if (!query.trim()) return { all: 0, community: 0, product: 0, news: 0 } as Record<string, number>;
    const q = query.toLowerCase();
    const matched = allData.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.extra.toLowerCase().includes(q),
    );
    return {
      all: matched.length,
      community: matched.filter((i) => i.type === "community").length,
      product: matched.filter((i) => i.type === "product").length,
      news: matched.filter((i) => i.type === "news").length,
    };
  }, [query, allData]);

  // Fire-and-forget search recording (only first time per query)
  useEffect(() => {
    if (!loaded || !query.trim()) return;
    const key = `${query.trim().toLowerCase()}::${typeFilter}`;
    if (recordedRef.current.has(key)) return;
    recordedRef.current.add(key);
    void apiFetch("/api/search-record", {
      method: "POST",
      body: JSON.stringify({ query: query.trim(), source: "site", resultCount: results.length }),
    }).catch(() => {});
  }, [query, loaded, results.length, typeFilter]);

  const typeLabel = { community: "社区", product: "产品", news: "资讯" };
  const typeHref = (item: SearchResult) => {
    switch (item.type) {
      case "community": return `/communities/${item.id}`;
      case "product": return "/plaza";
      case "news": return `/news/${item.id}`;
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <h1 className="text-3xl font-bold mb-2">搜索</h1>
      <p className="text-muted-foreground mb-6">搜索社区、产品、资讯</p>

      <Input
        placeholder="输入关键词搜索..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-8"
      />

      {!loaded && (
        <p className="text-sm text-muted-foreground mb-4">索引加载中…</p>
      )}

      {loaded && query.trim() && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground mr-1">筛选：</span>
          {([
            { key: "all", label: "全部" },
            { key: "community", label: "社区" },
            { key: "product", label: "产品" },
            { key: "news", label: "资讯" },
          ] as const).map((opt) => {
            const active = typeFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTypeFilter(opt.key)}
                className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:border-primary hover:text-primary"
                }`}
              >
                {opt.label}
                <span className={`ml-1.5 ${active ? "opacity-80" : "text-muted-foreground"}`}>{counts[opt.key] ?? 0}</span>
              </button>
            );
          })}
          <span className="ml-auto text-xs text-muted-foreground">{results.length} 个结果</span>
        </div>
      )}

      {loaded && query.trim() && results.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            <p className="mb-3">没有匹配 “<span className="text-foreground">{query}</span>” 的内容</p>
            <p>试试更短的关键词，或者浏览：
              <Link href="/communities" className="text-primary hover:underline mx-1">社区</Link>·
              <Link href="/plaza" className="text-primary hover:underline mx-1">广场</Link>·
              <Link href="/news" className="text-primary hover:underline mx-1">资讯</Link>
            </p>
          </CardContent>
        </Card>
      )}

      {loaded && !query.trim() && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            <p className="mb-3">输入关键词开始搜索 — 覆盖社区、产品、资讯</p>
            <p className="flex flex-wrap items-center justify-center gap-2">
              <span>试试：</span>
              {["深圳", "AI", "杭州", "黑客松", "开源"].map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => setQuery(kw)}
                  className="px-2.5 py-1 rounded-full border bg-background hover:border-primary hover:text-primary transition-colors"
                >
                  {kw}
                </button>
              ))}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {results.map((item, i) => (
          <Card key={`${item.type}-${item.id}-${i}`} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{typeLabel[item.type]}</Badge>
                <span className="text-xs text-muted-foreground">{item.extra}</span>
              </div>
              <CardTitle className="text-base">
                <Link href={typeHref(item)} className="hover:text-primary">
                  {item.title}
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground line-clamp-2">{item.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
