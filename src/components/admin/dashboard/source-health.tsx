import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export interface SourceHealthRow {
  id: string;
  name: string;
  enabled: boolean;
  status: string;
  last_run: string | null;
  last_error: string | null;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  success: "default",
  partial: "secondary",
  failed: "destructive",
  never: "outline",
};

export function SourceHealth({ sources }: { sources: SourceHealthRow[] }) {
  if (sources.length === 0) {
    return <div className="py-8 text-center text-sm text-muted-foreground">暂无数据源</div>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>名称</TableHead>
          <TableHead>状态</TableHead>
          <TableHead>启用</TableHead>
          <TableHead>最近运行</TableHead>
          <TableHead>最近错误</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sources.map((s) => (
          <TableRow key={s.id}>
            <TableCell>
              <Link href={`/admin/sources/${s.id}`} className="hover:underline font-medium">
                {s.name}
              </Link>
            </TableCell>
            <TableCell>
              <Badge variant={STATUS_VARIANT[s.status] ?? "outline"}>{s.status}</Badge>
            </TableCell>
            <TableCell>
              <Badge variant={s.enabled ? "default" : "secondary"}>
                {s.enabled ? "是" : "否"}
              </Badge>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {s.last_run ? new Date(s.last_run).toLocaleString("zh-CN") : "—"}
            </TableCell>
            <TableCell className="text-xs text-destructive max-w-xs truncate" title={s.last_error ?? ""}>
              {s.last_error ?? "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
