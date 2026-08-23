import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import PageClient from "./chat-client";

export const metadata: Metadata = pageMetadata({
  title: "AI 助手",
  description: "基于 OPC Group 数据训练的 AI 助手，帮你查询社区、产品、资讯，回答创业问题。",
  path: "/chat",
});

export default function Page() {
  return (
    <>
      <BreadcrumbJsonLd items={[
        { name: "首页", url: "/" },
        { name: "AI 助手", url: "/chat" },
      ]} />
      <PageClient />
    </>
  );
}
