import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import PageClient from "./search-client";

export const metadata: Metadata = pageMetadata({
  title: "全站搜索",
  description: "搜索 OPC 社区、创业者产品、行业资讯 — 覆盖全站结构化数据。",
  path: "/search",
});

export default function Page() {
  return (
    <>
      <BreadcrumbJsonLd items={[
        { name: "首页", url: "/" },
        { name: "搜索", url: "/search" },
      ]} />
      <PageClient />
    </>
  );
}
