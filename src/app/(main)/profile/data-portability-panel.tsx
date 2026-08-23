"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Upload, Database, AlertCircle } from "lucide-react";

/**
 * Profile section for exporting and importing personal data.
 *
 * Export triggers a browser download via fetch + blob URL.
 * Import posts a multipart/form-data to /api/v1/me/import and shows a summary.
 */
export function DataPortabilityPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [lastImport, setLastImport] = useState<{
    counts: Record<string, number>;
    skipped: number;
    node_id: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    setError(null);
    setBusy("export");
    try {
      const res = await fetch("/api/v1/me/export", { method: "GET" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="(.+)"/);
      const filename = match?.[1] ?? "opc-export.zip";

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function handleImport(file: File) {
    setError(null);
    setLastImport(null);
    setBusy("import");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/me/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? `HTTP ${res.status}`);
      }
      setLastImport({
        counts: data.counts ?? {},
        skipped: data.skipped ?? 0,
        node_id: data.node_id ?? "?",
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="h-5 w-5" />
          数据可携性
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          你拥有自己的数据。导出会下载一个签名 zip，包含你发布的市场需求 / 评价 / 报价 / 社区笔记 / 收藏。
          导入会把这些内容写回当前账号（仅写入你自己的内容，不会冲撞原作者）。
        </p>

        <div className="flex flex-wrap gap-3">
          <Button onClick={handleExport} disabled={busy !== null} className="gap-2">
            <Download className="h-4 w-4" />
            {busy === "export" ? "导出中…" : "导出我的数据"}
          </Button>

          <Button
            variant="outline"
            disabled={busy !== null}
            className="gap-2"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            {busy === "import" ? "导入中…" : "导入 zip"}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
              e.target.value = "";
            }}
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {lastImport && (
          <div className="p-3 rounded-md bg-muted text-sm space-y-2">
            <p className="font-medium">导入完成（来源节点：{lastImport.node_id}）</p>
            <ul className="text-muted-foreground space-y-1">
              <li>市场需求：{lastImport.counts.marketplace_listings ?? 0} 条</li>
              <li>评价：{lastImport.counts.marketplace_reviews ?? 0} 条</li>
              <li>报价：{lastImport.counts.marketplace_quotes ?? 0} 条</li>
              <li>社区笔记：{lastImport.counts.community_notes ?? 0} 条</li>
              <li>收藏：{lastImport.counts.favorites ?? 0} 条</li>
              {typeof lastImport.counts.user_identities === "number" && (
                <li>去中心化身份：{lastImport.counts.user_identities ?? 0} 个</li>
              )}
              <li>跳过（非本人创建）：{lastImport.skipped} 条</li>
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}