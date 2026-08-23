"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // NEXT_REDIRECT is a normal control-flow mechanism in Next.js App Router.
  // When the error boundary catches it (Next.js 16 quirk), silently retry
  // instead of showing a broken error page. The retry triggers the redirect.
  useEffect(() => {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) {
      window.location.reload();
    }
  }, [error]);

  useEffect(() => {
    // Surface to the browser console + (later) telemetry
    console.error("[opc-group] route error:", error);
  }, [error]);

  return (
    <div className="container mx-auto px-4 py-20 max-w-2xl flex flex-col items-center text-center gap-6">
      <div className="h-14 w-14 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">出错了</h1>
        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
          页面渲染时遇到问题。你可以刷新重试，或回到首页继续浏览。
        </p>
        {error.digest && (
          <p className="text-xs text-muted-foreground/70 font-mono">
            错误码：{error.digest}
          </p>
        )}
      </div>
      <Card className="w-full border-dashed">
        <CardContent className="py-6 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={reset}>
            <RefreshCw className="h-4 w-4 mr-1.5" />
            重试
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">
              <Home className="h-4 w-4 mr-1.5" />
              返回首页
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
