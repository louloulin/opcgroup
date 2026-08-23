import type { Metadata } from "next";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { HelpCircle } from "lucide-react";

export const metadata: Metadata = {
  title: "常见问题",
  description: "OPC Group 常见问题解答",
};

const faqs = [
  {
    q: "什么是 OPC？",
    a: "OPC（One Person Company）即一人公司，是指由一个人独立运营的公司或项目。这种模式适合自由职业者、独立开发者、内容创作者等轻创业者，具有运营成本低、决策快、灵活性高的特点。",
  },
  {
    q: "如何入驻 OPC 社区？",
    a: "浏览社区列表，选择感兴趣的社区，查看入驻指南并联系社区负责人。部分社区需要审核，审核通过后即可入驻。不同社区的入驻条件、价格和服务各有特色，建议多对比后选择。",
  },
  {
    q: "OPC Group 的数据来源是什么？",
    a: "我们的数据来自人工核实 + 创业者共创 + AI Agent 自动采集。每个社区信息都经过团队核实，确保准确性和时效性。AI Agent 会自动抓取公开数据源，经人工审核后上架。社区信息会定期更新，创业者也可通过平台提交纠错或补充信息。",
  },
  {
    q: "如何成为认证创业者？",
    a: "通过创业者入驻表单提交申请，填写个人信息、身份类型、业务类型和项目简介。审核通过后即可获得认证标识，展示在创业者广场，让更多人发现你的产品。",
  },
  {
    q: "OPC 雷达是什么？",
    a: "OPC 雷达是我们的周刊产品，每周精选 OPC 行业动态、政策解读、创业案例等内容。帮助创业者快速了解行业趋势，发现商业机会。目前已发布 32 期，覆盖全国主要城市。",
  },
  {
    q: "同城功能如何使用？",
    a: "同城页面展示各城市的 OPC 社区分布和特色标签。点击城市卡片可查看该城市的所有社区，帮助创业者发现身边的创业资源和同城伙伴。",
  },
  {
    q: "城市主理人是什么？",
    a: "城市主理人是 OPC Group 在各城市的本地运营负责人，负责社区对接、活动组织和本地创业者服务。如果你对某个城市熟悉且有创业社群资源，欢迎申请成为城市主理人。",
  },
  {
    q: "是否支持移动端？",
    a: "OPC Group 网站支持响应式设计，可在手机、平板等移动设备上正常浏览。移动端适配了所有核心功能，包括社区浏览、雷达阅读、创业者入驻等。",
  },
  {
    q: "社区信息有误怎么办？",
    a: "如果发现社区信息有误或需要更新，可以通过 contact@opcgroup.com 联系我们，或在社区详情页提交纠错反馈。我们会尽快核实并更新。",
  },
  {
    q: "AI Agent 如何接入 OPC Group？",
    a: "OPC Group 提供了 5 个原生 Agent 协议端点：A2A AgentCard、Anthropic skill.md、llms.txt、结构化 JSON feed 和 /api/agents/feed。任何 LLM 都可以发现、消费和贡献 OPC 数据。详见 /agents 页面。",
  },
];

export default function FaqPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <div className="flex items-center gap-3 mb-2">
        <HelpCircle className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold">常见问题</h1>
      </div>
      <p className="text-muted-foreground mb-8">关于 OPC Group 的常见问题解答</p>

      <Accordion multiple defaultValue={[]} className="space-y-3">
        {faqs.map((faq, i) => (
          <AccordionItem key={i} value={`faq-${i}`} className="border rounded-lg px-4 data-[state=open]:border-primary/30 data-[state=open]:bg-primary/5 transition-all">
            <AccordionTrigger className="text-left text-base font-medium hover:no-underline py-4">
              {faq.q}
            </AccordionTrigger>
            <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-4">
              {faq.a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
