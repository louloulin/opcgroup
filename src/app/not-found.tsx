import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Home, Search, Compass, Bot } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container mx-auto px-4 py-20 max-w-2xl flex flex-col items-center text-center gap-6">
      <div className="space-y-3">
        <p className="text-7xl font-bold tracking-tighter text-primary">404</p>
        <h1 className="text-2xl font-bold">页面找不到了</h1>
        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
          你访问的页面不存在、已被移动，或者还在筹备中。下面是一些可能你想去的地方：
        </p>
      </div>

      <Card className="w-full border-dashed">
        <CardContent className="py-6 grid sm:grid-cols-2 gap-3">
          <Link
            href="/"
            className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left"
          >
            <Home className="h-5 w-5 mt-0.5 text-primary" />
            <div>
              <p className="font-medium">返回首页</p>
              <p className="text-xs text-muted-foreground">浏览全部模块</p>
            </div>
          </Link>
          <Link
            href="/search"
            className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left"
          >
            <Search className="h-5 w-5 mt-0.5 text-primary" />
            <div>
              <p className="font-medium">全站搜索</p>
              <p className="text-xs text-muted-foreground">社区 / 产品 / 资讯</p>
            </div>
          </Link>
          <Link
            href="/communities"
            className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left"
          >
            <Compass className="h-5 w-5 mt-0.5 text-primary" />
            <div>
              <p className="font-medium">OPC 社区目录</p>
              <p className="text-xs text-muted-foreground">120+ 社区</p>
            </div>
          </Link>
          <Link
            href="/agents"
            className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left"
          >
            <Bot className="h-5 w-5 mt-0.5 text-primary" />
            <div>
              <p className="font-medium">AI Agent 接入</p>
              <p className="text-xs text-muted-foreground">让 Agent 帮你提交</p>
            </div>
          </Link>
        </CardContent>
      </Card>

      <Button asChild>
        <Link href="/">回到首页</Link>
      </Button>
    </div>
  );
}
