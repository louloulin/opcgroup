"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExternalLink, Sparkles, Search, X } from "lucide-react";
import { BulkActions } from "./bulk-actions";

export type ReviewItem = {
  id: string;
  target_type: string;
  status: string;
  created_at: string;
  extracted_item_id: string;
  extracted_items: {
    id: string;
    url: string;
    title: string | null;
    summary: string | null;
    excerpt: string | null;
    image: string | null;
    source_id: string | null;
    data_sources: { name: string } | { name: string }[] | null;
  } | null;
};

const targetLabel: Record<string, string> = {
  product: "产品",
  news: "资讯",
  community: "社区",
  radar: "雷达",
  event: "赛事",
  tool: "工具",
  venue: "场地",
};

const cardVariant: Variants = {
  hidden: { opacity: 0, y: 8, scale: 0.98 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] } },
};

function getPreviewHref(targetType: string, ei: ReviewItem["extracted_items"]): string | null {
  if (!ei) return null;
  const id = ei.id;
  switch (targetType) {
    case "radar": {
      const m = ei.url && ei.url.match(/\/radar\/(\d+)\/?$/);
      return m ? `/radar/${m[1]}` : `/radar/${id}`;
    }
    case "news":
      return `/news/${id}`;
    case "product":
      return `/plaza#${id}`;
    case "community":
      return `/communities#${id}`;
    case "tool":
      return `/tools#${id}`;
    case "venue":
      return `/venues#${id}`;
    case "event":
      return `/events#${id}`;
    default:
      return null;
  }
}

export function ReviewList({ items }: { items: ReviewItem[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [filterTarget, setFilterTarget] = useState("");
  const [filterSource, setFilterSource] = useState("");

  const targetTypes = useMemo(() => [...new Set(items.map(i => i.target_type))].sort(), [items]);
  const sourceNames = useMemo(() => [...new Set(items.map(i => {
    const ds = i.extracted_items?.data_sources;
    return Array.isArray(ds) ? ds[0]?.name : ds?.name;
  }).filter(Boolean))].sort(), [items]);

  const filtered = useMemo(() => {
    return items.filter(it => {
      if (filterTarget && it.target_type !== filterTarget) return false;
      if (filterSource) {
        const ds = it.extracted_items?.data_sources;
        const name = Array.isArray(ds) ? ds[0]?.name : ds?.name;
        if (name !== filterSource) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        const ei = it.extracted_items;
        const haystack = [ei?.title, ei?.summary, ei?.url].filter(Boolean).join(" ").toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, filterTarget, filterSource, search]);

  return (
    <>
      <BulkActions items={filtered} selected={selected} setSelected={setSelected} />

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="搜索标题、摘要、URL…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9"
          />
        </div>
        <select
          value={filterTarget}
          onChange={e => setFilterTarget(e.target.value)}
          className="h-9 rounded-md border bg-background px-3 text-sm"
        >
          <option value="">全部类型</option>
          {targetTypes.map(t => (
            <option key={t} value={t}>{targetLabel[t] ?? t}</option>
          ))}
        </select>
        <select
          value={filterSource}
          onChange={e => setFilterSource(e.target.value)}
          className="h-9 rounded-md border bg-background px-3 text-sm max-w-[180px]"
        >
          <option value="">全部来源</option>
          {sourceNames.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {(search || filterTarget || filterSource) && (
          <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setFilterTarget(""); setFilterSource(""); }}>
            <X className="h-3.5 w-3.5 mr-1" />清除
          </Button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} / {items.length} 条
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">没有匹配的审核项</CardContent></Card>
      ) : (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
          {filtered.map((it, i) => {
          const ei = it.extracted_items;
          const ds = ei?.data_sources;
          const sourceName = Array.isArray(ds) ? ds[0]?.name : ds?.name;
          const preview = getPreviewHref(it.target_type, ei);
          return (
            <motion.div
              key={it.id}
              layout
              variants={cardVariant}
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
              transition={{ delay: i * 0.04 }}
            >
            <Card className={selected.has(it.id) ? "ring-2 ring-primary" : undefined}>
              <div className="flex items-stretch gap-2">
                <div className="flex items-center pl-4">
                  <input
                    type="checkbox"
                    aria-label="select"
                    className="h-4 w-4"
                    checked={selected.has(it.id)}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(it.id);
                      else next.delete(it.id);
                      setSelected(next);
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <CardHeader>
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline">{targetLabel[it.target_type] ?? it.target_type}</Badge>
                          <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>AI</Badge>
                          {sourceName && <Badge variant="outline" className="font-mono text-xs">{sourceName}</Badge>}
                        </div>
                        <CardTitle className="text-base leading-snug">{ei?.title ?? "（无标题）"}</CardTitle>
                        {ei?.summary && <CardDescription className="line-clamp-2 mt-1">{ei.summary}</CardDescription>}
                      </div>
                      <Button asChild size="sm">
                        <Link href={`/admin/review/${it.id}`}>审核</Link>
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                    <span className="font-mono truncate max-w-md">{ei?.url}</span>
                    {preview && (
                      <Link href={preview} className="hover:text-primary inline-flex items-center gap-1 shrink-0" title="站内预览">
                        <ExternalLink className="h-3 w-3" /> 预览
                      </Link>
                    )}
                    {ei?.url && (
                      <a href={ei.url} target="_blank" rel="noreferrer" className="hover:text-primary inline-flex items-center gap-1 shrink-0" title="原始来源">
                        <ExternalLink className="h-3 w-3" /> 源
                      </a>
                    )}
                    <span className="ml-auto shrink-0">{new Date(it.created_at).toLocaleString("zh-CN")}</span>
                  </CardContent>
                </div>
              </div>
            </Card>
            </motion.div>
          );
        })}
          </AnimatePresence>
      </div>
      )}
    </>
  );
}
