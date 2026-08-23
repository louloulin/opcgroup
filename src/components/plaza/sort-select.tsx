"use client";

import { ArrowUpDown } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

export function SortSelect({ currentSort }: { currentSort: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <div className="flex items-center gap-1 text-sm">
      <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
      <select
        className="bg-transparent text-sm border-0 focus:ring-0 cursor-pointer text-muted-foreground"
        value={currentSort}
        onChange={(e) => {
          const params = new URLSearchParams(searchParams.toString());
          params.set("sort", e.target.value);
          router.push(`/plaza?${params.toString()}`);
        }}
      >
        <option value="newest">最新发布</option>
        <option value="likes">最多喜欢</option>
        <option value="updated">最近更新</option>
      </select>
    </div>
  );
}
