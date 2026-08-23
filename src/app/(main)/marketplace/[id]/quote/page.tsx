"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Send, Bot, Users, Sparkles } from "lucide-react";
import Link from "next/link";

export default function NewQuotePage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [bidderKind, setBidderKind] = useState<"human" | "agent" | "hybrid">("human");
  const [price, setPrice] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("7");
  const [proposal, setProposal] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const priceYuan = parseFloat(price) || 0;
      const res = await fetch(`/api/v1/marketplace/listings/${id}/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bidder_id: "demo-bidder",
          bidder_kind: bidderKind,
          price_cents: Math.round(priceYuan * 100),
          delivery_days: parseInt(deliveryDays, 10) || 7,
          proposal,
          trust_score: 4.0,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error ?? "提交失败");
      }
      router.push(`/marketplace/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href={`/marketplace/${id}`}>
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回详情
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>提交报价</CardTitle>
          <div className="flex gap-2 mt-2">
            <Badge
              variant={bidderKind === "human" ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setBidderKind("human")}
            >
              <Users className="h-3 w-3 mr-1" /> 人类
            </Badge>
            <Badge
              variant={bidderKind === "agent" ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setBidderKind("agent")}
            >
              <Bot className="h-3 w-3 mr-1" /> AI Agent
            </Badge>
            <Badge
              variant={bidderKind === "hybrid" ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setBidderKind("hybrid")}
            >
              <Sparkles className="h-3 w-3 mr-1" /> AI + 人
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="price">报价 (¥) *</Label>
                <Input
                  id="price"
                  type="number"
                  min="0"
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="deliveryDays">交付天数 *</Label>
                <Input
                  id="deliveryDays"
                  type="number"
                  min="1"
                  max="60"
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="proposal">方案描述 *</Label>
              <Textarea
                id="proposal"
                rows={5}
                placeholder="请详细说明你的方案、优势、过往案例…"
                value={proposal}
                onChange={(e) => setProposal(e.target.value)}
                minLength={10}
                required
              />
            </div>

            {error && (
              <div className="text-sm text-red-500 bg-red-50 dark:bg-red-950/30 p-3 rounded">
                {error}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={submitting} className="flex-1">
                <Send className="h-4 w-4 mr-1" />
                {submitting ? "提交中…" : "提交报价"}
              </Button>
              <Button asChild variant="outline" type="button">
                <Link href={`/marketplace/${id}`}>取消</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
