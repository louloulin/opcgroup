import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Users, Globe, TrendingUp } from "lucide-react";

export function BrandStory() {
  return (
    <section className="py-16 bg-muted/20">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10">
          <Badge variant="outline" className="mb-4 text-sm">关于 OPC Group</Badge>
          <h2 className="text-3xl font-bold mb-4">
            OPC 创业者，在这里<span className="bg-gradient-to-r from-primary via-violet-500 to-cyan-500 bg-clip-text text-transparent">连接</span>、让世界<span className="bg-gradient-to-r from-primary via-violet-500 to-cyan-500 bg-clip-text text-transparent">看见</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            最真最全的一人公司（OPC）社区信息平台。人工核实 + 创业者共创，收录全国 OPC 社区，提供真实入驻攻略、费用对比、政策福利，是一人公司创业者找 OPC 社区的首选平台。
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Building2, title: "社区地图", desc: "收录全国 66+ OPC 社区，按城市筛选，一键对比", color: "text-emerald-500" },
            { icon: Users, title: "创业者广场", desc: "120+ 款产品展示，连接潜在用户和合作伙伴", color: "text-violet-500" },
            { icon: Globe, title: "全国政策库", desc: "131 条政策，覆盖 20 个省份，补贴/算力/免租", color: "text-amber-500" },
            { icon: TrendingUp, title: "AI 驱动", desc: "AI Agent 实时发现 + 人工审核，数据透明可追溯", color: "text-cyan-500" },
          ].map((item) => (
            <Card key={item.title} className="hover:shadow-md transition-all duration-300 group border-muted">
              <CardContent className="pt-6 text-center">
                <item.icon className={`h-8 w-8 mx-auto mb-3 ${item.color} group-hover:scale-110 transition-transform`} />
                <h3 className="font-semibold mb-1">{item.title}</h3>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
