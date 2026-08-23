import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { Bot, Rss, FileJson, Code, Store, Sparkles, Wrench } from "lucide-react";

const productLinks = [
  { href: "/community/jobs", label: "协作悬赏", desc: "社区的接单与悬赏", icon: Store },
  { href: "/community", label: "Community", desc: "小红书式社区", icon: Sparkles },
  { href: "/agents", label: "Agents", desc: "AI Agent 浏览", icon: Bot },
  { href: "/tools", label: "Tools", desc: "OPC 工具集", icon: Wrench },
];

const resourceLinks = [
  { href: "/news", label: "资讯" },
  { href: "/radar", label: "雷达周报" },
  { href: "/events", label: "赛事" },
  { href: "/plaza", label: "创业者广场" },
  { href: "/communities", label: "OPC 社区列表" },
  { href: "/local", label: "同城" },
  { href: "/data", label: "数据看板" },
  { href: "/models", label: "AI 模型广场" },
];

const aboutLinks = [
  { href: "/about", label: "关于我们" },
  { href: "/faq", label: "FAQ" },
  { href: "/privacy", label: "隐私政策" },
  { href: "/sitemap.xml", label: "sitemap.xml" },
];

const agentLinks = [
  { href: "/agents", label: "Agent 入口", icon: null },
  { href: "/agents/manifest.json", label: "manifest.json", icon: FileJson },
  { href: "/agents/skill.md", label: "skill.md", icon: Code },
  { href: "/agents/card.json", label: "card.json", icon: FileJson },
  { href: "/api/agents/feed", label: "JSON feed", icon: Rss },
];

export function Footer() {
  return (
    <footer className="border-t bg-muted/30 mt-20 hidden md:block">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                OG
              </div>
              <span className="text-lg font-bold">OPC Group</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              最真最全的一人公司（OPC）社区信息平台。<br />
              AI Agent + 人工审核 · 数据透明可追溯。
            </p>
            <div className="flex items-center gap-2 mb-3">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-xs text-muted-foreground">系统在线 · 实时数据</span>
            </div>
            <Link href="/signup" className="text-sm text-primary hover:underline">
              注册账号 →
            </Link>
          </div>

          {/* 产品 */}
          <div>
            <h4 className="font-semibold mb-3 text-sm">产品</h4>
            <ul className="space-y-3">
              {productLinks.map((l) => {
                const Icon = l.icon;
                return (
                  <li key={l.href}>
                    <Link href={l.href} className="group inline-flex items-start gap-2">
                      <Icon className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium group-hover:text-primary transition-colors">{l.label}</div>
                        <div className="text-xs text-muted-foreground">{l.desc}</div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* 资源 */}
          <div>
            <h4 className="font-semibold mb-3 text-sm">资源</h4>
            <ul className="space-y-2">
              {resourceLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <h4 className="font-semibold mb-3 text-sm mt-6 flex items-center gap-1">
              <Bot className="h-3 w-3 text-violet-500" />
              AI Agent
            </h4>
            <ul className="space-y-2">
              {agentLinks.map((l) => {
                const Icon = l.icon;
                return (
                  <li key={l.href}>
                    <a href={l.href} className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1">
                      {Icon && <Icon className="h-3 w-3" />}
                      {l.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* 关于 */}
          <div>
            <h4 className="font-semibold mb-3 text-sm">关于</h4>
            <ul className="space-y-2">
              {aboutLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <h4 className="font-semibold mb-3 text-sm mt-6">联系</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>contact@opcgroup.com</li>
              <li>微信公众号：OPC Group</li>
              <li>
                <Link href="/login" className="text-primary hover:underline">用户登录</Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-foreground transition-colors text-xs">管理员登录</Link>
              </li>
            </ul>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="text-xs text-muted-foreground">
            © 2026 OPC Group. 一人公司 (One-Person Company) 中文社区.  |  <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer" class="hover:text-foreground">京ICP备2025122039号-2</a>  |  <a href="https://beian.mps.gov.cn/" target="_blank" rel="noopener noreferrer" class="hover:text-foreground">京公网安备11011502039750号</a>
            <span className="ml-2">
              数据 · 内容{" "}
              <a href="https://creativecommons.org/licenses/by-nc/4.0/" className="hover:text-foreground">
                CC BY-NC 4.0
              </a>
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link href="/agents" className="hover:text-foreground transition-colors inline-flex items-center gap-1">
              <Bot className="h-3 w-3" /> for Agents
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
