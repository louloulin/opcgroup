import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Cpu, Image as ImageIcon, Mic, Hash, ExternalLink, Zap, Star, Globe } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { EmptyState } from "@/components/empty-state";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { PageTransition } from "@/components/navigation/page-transition";
import { safeModels } from "@/lib/supabase/data-service";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "AI 模型广场",
  description: "稳定、低价的国内外 AI 模型中转服务 — OpenAI / Anthropic / DeepSeek / 通义千问 / 文心一言 / 智谱 / 月之暗面 等 18+ 模型对比。",
  path: "/models",
});

const CATEGORY_META = {
  text: { label: "文本生成", icon: Cpu, color: "text-sky-500", bg: "bg-sky-500/10" },
  image: { label: "图像生成", icon: ImageIcon, color: "text-fuchsia-500", bg: "bg-fuchsia-500/10" },
  voice: { label: "语音合成", icon: Mic, color: "text-amber-500", bg: "bg-amber-500/10" },
  embedding: { label: "Embedding", icon: Hash, color: "text-emerald-500", bg: "bg-emerald-500/10" },
  multimodal: { label: "多模态", icon: Sparkles, color: "text-violet-500", bg: "bg-violet-500/10" },
} as const;

const PROVIDER_META: Record<string, { name: string; color: string }> = {
  openai: { name: "OpenAI", color: "text-emerald-500" },
  anthropic: { name: "Anthropic", color: "text-orange-500" },
  deepseek: { name: "DeepSeek", color: "text-blue-500" },
  minimax: { name: "MiniMax", color: "text-pink-500" },
  qwen: { name: "通义千问", color: "text-violet-500" },
  ernie: { name: "文心一言", color: "text-blue-600" },
  zhipu: { name: "智谱清言", color: "text-cyan-500" },
  midjourney: { name: "Midjourney", color: "text-fuchsia-500" },
  stability: { name: "Stability", color: "text-amber-500" },
  elevenlabs: { name: "ElevenLabs", color: "text-rose-500" },
  bge: { name: "智源 BGE", color: "text-teal-500" },
};

function formatPrice(value: number | null): string {
  if (value === null || value === undefined || value === 0) return "—";
  if (value < 1) return `¥${value.toFixed(2)}`;
  return `¥${value}`;
}

function formatContext(tokens: number | null): string {
  if (!tokens) return "—";
  if (tokens >= 1000) return `${Math.round(tokens / 1000)}K`;
  return `${tokens}`;
}

export default async function ModelsPage() {
  // 直连 service_role 拿全量（含未启用）
  const models = await safeModels();

  // 按 category 分组
  const byCategory: Record<string, typeof models> = {};
  for (const m of models) {
    if (!byCategory[m.category]) byCategory[m.category] = [];
    byCategory[m.category].push(m);
  }

  const totalCategories = Object.keys(byCategory).length;
  const totalModels = models.length;

  return (
    <PageTransition>
    <div className="container mx-auto px-4 py-10 max-w-7xl">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs sm:text-sm font-medium mb-4 border border-primary/20">
          <Sparkles className="h-3.5 w-3.5" />
          稳定 · 低价 · 国内外全覆盖
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight flex items-center gap-3">
          <Cpu className="h-8 w-8 text-primary" />
          AI 模型广场
        </h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          收录 {totalModels}+ 主流 AI 模型，覆盖文本 / 图像 / 语音 / Embedding 4 大类目。
          按价格 · 上下文窗口 · 国内可用性筛选，帮你找到最适合的模型。
        </p>
        <div className="flex flex-wrap items-center gap-3 mt-4 text-sm">
          <Badge variant="outline" className="px-3 py-1">
            <Globe className="h-3 w-3 mr-1" /> 国内可用 <span className="ml-1 font-semibold">{models.filter(m => m.domestic).length}</span>
          </Badge>
          <Badge variant="outline" className="px-3 py-1">
            <Star className="h-3 w-3 mr-1" /> 编辑推荐 <span className="ml-1 font-semibold">{models.filter(m => m.hot).length}</span>
          </Badge>
          <Badge variant="outline" className="px-3 py-1">
            <Zap className="h-3 w-3 mr-1" /> 多模态 <span className="ml-1 font-semibold">{models.filter(m => m.multimodal).length}</span>
          </Badge>
        </div>
      </div>

      {models.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title="模型库准备中"
          description="AI 模型广场正在初始化。运行 pnpm db:reset + 导入 supabase/seed_data_parity.sql 即可填充 18+ 模型。"
        />
      ) : (
        <div className="space-y-10">
          {Object.entries(CATEGORY_META).map(([catKey, meta]) => {
            const list = byCategory[catKey];
            if (!list || list.length === 0) return null;
            const Icon = meta.icon;
            return (
              <section key={catKey}>
                <div className="flex items-center gap-2 mb-4">
                  <div className={`p-2 rounded-lg ${meta.bg}`}>
                    <Icon className={`h-5 w-5 ${meta.color}`} />
                  </div>
                  <h2 className="text-xl font-bold">{meta.label}</h2>
                  <Badge variant="secondary">{list.length}</Badge>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {list.map((m) => {
                    const provider = PROVIDER_META[m.provider] ?? { name: m.provider, color: "text-muted-foreground" };
                    return (
                      <Card key={m.id} className="hover:shadow-md transition-all hover:border-primary/30">
                        <CardHeader>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                {m.hot && (
                                  <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-[10px] px-1.5 py-0">
                                    <Star className="h-2.5 w-2.5 mr-0.5 fill-amber-500" /> 推荐
                                  </Badge>
                                )}
                                {m.domestic && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-emerald-500/30 text-emerald-600">
                                    国内可用
                                  </Badge>
                                )}
                                {m.multimodal && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-violet-500/30 text-violet-600">
                                    <Sparkles className="h-2.5 w-2.5 mr-0.5" /> 多模态
                                  </Badge>
                                )}
                              </div>
                              <CardTitle className="text-lg leading-tight">{m.name}</CardTitle>
                              <p className={`text-xs font-medium mt-0.5 ${provider.color}`}>{provider.name}</p>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 min-h-[2.5em]">
                            {m.description}
                          </p>
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div>
                              <div className="text-muted-foreground">输入价格</div>
                              <div className="font-mono font-semibold text-foreground">
                                {formatPrice(m.inputPrice)}<span className="text-[9px] text-muted-foreground">/1M tok</span>
                              </div>
                            </div>
                            <div>
                              <div className="text-muted-foreground">输出价格</div>
                              <div className="font-mono font-semibold text-foreground">
                                {formatPrice(m.outputPrice)}<span className="text-[9px] text-muted-foreground">/1M tok</span>
                              </div>
                            </div>
                            <div className="col-span-2">
                              <div className="text-muted-foreground">上下文窗口</div>
                              <div className="font-mono font-semibold text-foreground">{formatContext(m.contextWindow)} tokens</div>
                            </div>
                          </div>
                          {m.capabilities && m.capabilities.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {m.capabilities.slice(0, 4).map((cap: string) => (
                                <span key={cap} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                  {cap}
                                </span>
                              ))}
                            </div>
                          )}
                          {m.url && (
                            <a
                              href={m.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                            >
                              官方文档 <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <BreadcrumbJsonLd
        items={[{ name: "首页", path: "/" }, { name: "AI 模型广场", path: "/models" }]}
      />
    </div>
    </PageTransition>
  );
}
