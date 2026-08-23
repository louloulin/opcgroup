import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { Building2, Users, Sparkles, Target, Heart, Zap, Bot, Globe } from "lucide-react";

export const metadata: Metadata = {
  title: "关于我们",
  description: "关于 OPC Group — 国内最全的一人公司社区信息平台",
};

const values = [
  { icon: Target, title: "真实可信", desc: "每条社区信息人工核实，确保数据准确", color: "from-blue-500 to-cyan-500" },
  { icon: Heart, title: "开放共创", desc: "创业者共同维护和贡献社区数据", color: "from-rose-500 to-pink-500" },
  { icon: Zap, title: "赋能创业", desc: "降低创业门槛，让一人公司更简单", color: "from-amber-500 to-orange-500" },
  { icon: Bot, title: "AI 原生", desc: "AI Agent 自动采集 + 人工审核上架", color: "from-violet-500 to-purple-500" },
];

const milestones = [
  { date: "2026.06", title: "2.0 上线", desc: "新增数据统计、同城、AI Agent 接入" },
  { date: "2026.03", title: "120+ 社区", desc: "收录社区突破 120 个，覆盖 20+ 城市" },
  { date: "2026.01", title: "OPC 雷达", desc: "OPC 雷达周刊启动，覆盖全国行业动态" },
  { date: "2025.09", title: "AI Agent", desc: "AI Agent 数据闭环上线，自动采集 + 审核" },
  { date: "2025.06", title: "平台上线", desc: "OPC Group 平台上线，收录首批 10 个社区" },
];

const team = [
  { name: "OPC 核心团队", role: "产品 & 运营", desc: "负责社区核实、内容审核和产品迭代" },
  { name: "城市主理人", role: "本地运营", desc: "覆盖深圳、北京、上海等 20+ 城市本地对接" },
  { name: "AI Agent", role: "数据采集", desc: "7×24 自动发现、解析、归一化公开数据源" },
];

export default function AboutPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Hero */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">关于 OPC Group</h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          面向一人公司创业者的社区信息平台，AI Agent + 人工审核，打造人机共生的创业生态
        </p>
        <div className="flex justify-center gap-4 mt-6">
          <Badge variant="secondary" className="gap-1"><Building2 className="h-3 w-3"/>120+ 社区</Badge>
          <Badge variant="secondary" className="gap-1"><Globe className="h-3 w-3"/>20+ 城市</Badge>
          <Badge variant="secondary" className="gap-1"><Users className="h-3 w-3"/>61+ 产品</Badge>
        </div>
      </div>

      {/* Mission */}
      <Card className="mb-8 border-primary/20 bg-gradient-to-br from-primary/5 to-violet-500/5">
        <CardContent className="pt-6">
          <h2 className="text-2xl font-bold mb-3 flex items-center gap-2"><Sparkles className="h-6 w-6 text-primary"/>我们的使命</h2>
          <p className="text-muted-foreground leading-relaxed">
            OPC Group 致力于为一人公司（OPC）创业者提供最全面、最真实的社区信息和创业资源。
            我们人工核实每一个社区信息，确保数据的准确性和时效性，帮助创业者找到最适合自己的创业空间。
            AI Agent 自动发现公开数据源，经人工审核后上架，实现人机协同的数据闭环。
          </p>
        </CardContent>
      </Card>

      {/* What We Do */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <h2 className="text-2xl font-bold mb-4">我们做什么</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: Building2, title: "社区收录", desc: "核实全国 120+ OPC 社区，覆盖 20+ 城市" },
              { icon: Sparkles, title: "创业者广场", desc: "展示一人公司产品和项目，连接用户和伙伴" },
              { icon: Bot, title: "AI 数据闭环", desc: "Agent 自动采集 → 人工审核 → 上架" },
              { icon: Globe, title: "OPC 雷达", desc: "每周发布行业周报，追踪动态与政策" },
            ].map((item) => (
              <div key={item.title} className="flex gap-3 p-3 rounded-lg bg-muted/30">
                <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                  <item.icon className="h-5 w-5 text-primary"/>
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{item.title}</h3>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Values */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {values.map((v) => (
          <Card key={v.title} className="text-center hover:shadow-md transition-shadow">
            <CardContent className="pt-6">
              <div className={`inline-flex p-3 rounded-xl bg-gradient-to-br ${v.color} text-white mb-3`}>
                <v.icon className="h-6 w-6"/>
              </div>
              <h3 className="font-semibold text-sm mb-1">{v.title}</h3>
              <p className="text-xs text-muted-foreground">{v.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Timeline */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <h2 className="text-2xl font-bold mb-6">发展历程</h2>
          <div className="space-y-0">
            {milestones.map((m, i) => (
              <div key={m.date} className="flex gap-4 pb-6 last:pb-0">
                <div className="flex flex-col items-center">
                  <div className={`w-3 h-3 rounded-full ${i === 0 ? "bg-primary" : "bg-muted-foreground/30"} shrink-0 mt-1.5`}/>
                  {i < milestones.length - 1 && <div className="w-px flex-1 bg-border mt-1"/>}
                </div>
                <div className="pb-2">
                  <span className="text-xs font-mono text-primary">{m.date}</span>
                  <h3 className="font-semibold text-sm">{m.title}</h3>
                  <p className="text-xs text-muted-foreground">{m.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Team */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <h2 className="text-2xl font-bold mb-4">团队</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {team.map((t) => (
              <div key={t.name} className="p-4 rounded-lg bg-muted/30 text-center">
                <h3 className="font-semibold text-sm">{t.name}</h3>
                <p className="text-xs text-primary mb-1">{t.role}</p>
                <p className="text-xs text-muted-foreground">{t.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Contact */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-2xl font-bold mb-3">联系我们</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-muted-foreground">
            <div><span className="font-medium text-foreground">邮箱</span><br/>contact@opcgroup.com</div>
            <div><span className="font-medium text-foreground">微信公众号</span><br/>OPC Group</div>
            <div><span className="font-medium text-foreground">GitHub</span><br/>github.com/opc-group</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
