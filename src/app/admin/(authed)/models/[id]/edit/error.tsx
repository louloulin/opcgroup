"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])
  return (
    <div className="flex flex-col items-start gap-4 p-6">
      <h2 className="text-lg font-semibold">出错了</h2>
      <p className="text-sm text-muted-foreground">{error.message || "未知错误"}</p>
      {error.digest && <code className="text-xs text-muted-foreground">digest: {error.digest}</code>}
      <Button onClick={reset}>重试</Button>
    </div>
  )
}
