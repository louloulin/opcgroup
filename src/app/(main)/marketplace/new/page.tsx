"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Bot, Users, ArrowLeft, Check } from "lucide-react";
import Link from "next/link";

export default function NewListingPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const initialKind = sp.get("kind") === "service" ? "service" : "demand";

  const [kind, setKind] = useState<"demand" | "service">(initialKind);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [tags, setTags] = useState("");
  const [category, setCategory] = useState("");
  const [agentRequired, setAgentRequired] = useState(false);
  const [humanRequired, setHumanRequired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const budgetYuan = parseFloat(budget) || 0;
      const res = await fetch("/api/v1/marketplace/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          title,
          description,
          budget_cents: Math.round(budgetYuan * 100),
          currency: "CNY",
          category: category || null,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
          agent_required: agentRequired,
          human_required: humanRequired,
          author_id: "demo-user",
        }),
      });

      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error ?? "提交失败");
      }
      const json = await res.json();
      router.push(`/marketplace/${json.listing.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/marketplace">
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回 Marketplace
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {kind === "demand" ? "发布需求" : "上架服务"}
          </CardTitle>
          <div className="flex gap-2 mt-2">
            <Badge
              variant={kind === "demand" ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setKind("demand")}
            >
              需求方
            </Badge>
            <Badge
              variant={kind === "service" ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setKind("service")}
            >
              服务方
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="title">标题 *</Label>
              <Input
                id="title"
                placeholder={kind === "demand" ? "我需要一个 AI Agent 帮我…" : "我可以提供…"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                minLength={5}
                required
              />
            </div>

            <div>
              <Label htmlFor="description">详细描述 *</Label>
              <Textarea
                id="description"
                rows={5}
                placeholder="请详细描述你的需求或服务内容…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                minLength={10}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="budget">{kind === "demand" ? "预算 (¥)" : "报价 (¥)"}</Label>
                <Input
                  id="budget"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="5000"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="category">类目</Label>
                <Input
                  id="category"
                  placeholder="AI 开发 / 设计 / 营销"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="tags">标签 (逗号分隔)</Label>
              <Input
                id="tags"
                placeholder="Python, LLM, RAG"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agentRequired}
                  onChange={(e) => setAgentRequired(e.target.checked)}
                  className="rounded"
                />
                <Bot className="h-4 w-4" /> AI Agent 接单
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={humanRequired}
                  onChange={(e) => setHumanRequired(e.target.checked)}
                  className="rounded"
                />
                <Users className="h-4 w-4" /> 人类专家接单
              </label>
            </div>

            {error && (
              <div className="text-sm text-red-500 bg-red-50 dark:bg-red-950/30 p-3 rounded">
                {error}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={submitting} className="flex-1">
                <Check className="h-4 w-4 mr-1" />
                {submitting ? "发布中…" : "发布"}
              </Button>
              <Button asChild variant="outline" type="button">
                <Link href="/marketplace">取消</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
