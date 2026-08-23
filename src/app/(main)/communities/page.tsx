import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import CommunitiesList from "./communities-list";

export const metadata: Metadata = pageMetadata({
  title: "OPC 社区目录",
  description: "全国 120+ 一人公司创业社区，覆盖深圳、北京、上海、杭州、成都等 20+ 城市。查看入驻指南、容量、价格、FAQ。",
  path: "/communities",
});

export default function CommunitiesPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "首页", url: "/" }, { name: "OPC 社区", url: "/communities" }]} />
      <Suspense fallback={<div className="container mx-auto px-4 py-8">加载中...</div>}>
        <CommunitiesList />
      </Suspense>
    </>
  );
}
