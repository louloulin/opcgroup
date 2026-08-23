import { NewSourceForm } from "./form";

export const dynamic = "force-static";

export default function NewSourcePage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">新增数据源</h1>
        <p className="text-muted-foreground mt-1">支持 RSS / JSON API / CSV / URL 摘要</p>
      </div>
      <NewSourceForm />
    </div>
  );
}
