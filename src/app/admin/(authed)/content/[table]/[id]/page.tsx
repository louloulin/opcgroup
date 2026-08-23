import { notFound, redirect } from "next/navigation";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireUser, AuthError } from "@/lib/auth/server";
import { ContentEditForm } from "./edit-form";export const dynamic = "force-dynamic";const ALLOWED_TABLES = ["communities", "products", "news", "events", "tools", "venues", "radar_issues"] as const;
type AllowedTable = typeof ALLOWED_TABLES[number];

const SCHEMAS: Record<AllowedTable, { fields: Array<{ key: string; label: string; type: "text" | "textarea" | "url" | "date" | "number"; placeholder?: string }> }> = {
  communities: {
    fields: [
      { key: "name", label: "名称", type: "text" },
      { key: "city", label: "城市", type: "text", placeholder: "如：杭州" },
      { key: "address", label: "地址", type: "text" },
      { key: "capacity", label: "容量", type: "number" },
      { key: "image", label: "封面图 URL", type: "url" },
      { key: "url", label: "官网 URL", type: "url" },
      { key: "summary", label: "简介", type: "textarea" },
      { key: "description", label: "详细描述", type: "textarea" },
    ],
  },
  products: {
    fields: [
      { key: "name", label: "产品名", type: "text" },
      { key: "author", label: "作者", type: "text" },
      { key: "category", label: "分类", type: "text" },
      { key: "image", label: "封面图 URL", type: "url" },
      { key: "url", label: "产品 URL", type: "url" },
      { key: "summary", label: "简介", type: "textarea" },
      { key: "description", label: "详细描述", type: "textarea" },
    ],
  },
  news: {
    fields: [
      { key: "title", label: "标题", type: "text" },
      { key: "category", label: "分类", type: "text" },
      { key: "image", label: "封面图 URL", type: "url" },
      { key: "url", label: "原文 URL", type: "url" },
      { key: "summary", label: "摘要", type: "textarea" },
      { key: "content", label: "正文", type: "textarea" },
      { key: "date", label: "日期", type: "date" },
    ],
  },
  events: {
    fields: [
      { key: "name", label: "赛事名", type: "text" },
      { key: "type", label: "类型 (meetup/hackathon/conference)", type: "text" },
      { key: "city", label: "城市", type: "text" },
      { key: "country", label: "国家", type: "text" },
      { key: "date", label: "日期", type: "date" },
      { key: "end_date", label: "结束日期", type: "date" },
      { key: "url", label: "URL", type: "url" },
      { key: "organizer", label: "主办方", type: "text" },
      { key: "capacity", label: "容量", type: "number" },
      { key: "price_range", label: "价格区间", type: "text", placeholder: "如：免费 / ¥99 起" },
      { key: "tags", label: "标签 (逗号分隔)", type: "text", placeholder: "AI, SaaS, 杭州" },
      { key: "image", label: "封面图 URL", type: "url" },
      { key: "summary", label: "简介", type: "textarea" },
      { key: "description", label: "详细描述", type: "textarea" },
    ],
  },
  tools: {
    fields: [
      { key: "name", label: "工具名", type: "text" },
      { key: "category", label: "分类", type: "text" },
      { key: "pricing", label: "定价", type: "text" },
      { key: "platforms", label: "支持平台", type: "text" },
      { key: "url", label: "URL", type: "url" },
      { key: "image", label: "封面图 URL", type: "url" },
      { key: "summary", label: "简介", type: "textarea" },
      { key: "description", label: "详细描述", type: "textarea" },
    ],
  },
  venues: {
    fields: [
      { key: "name", label: "场地名", type: "text" },
      { key: "city", label: "城市", type: "text" },
      { key: "country", label: "国家", type: "text" },
      { key: "address", label: "地址", type: "text" },
      { key: "type", label: "类型", type: "text" },
      { key: "capacity", label: "容量", type: "number" },
      { key: "price_range", label: "价格区间", type: "text" },
      { key: "amenities", label: "设施 (逗号分隔)", type: "text", placeholder: "WiFi, 投影, 咖啡" },
      { key: "url", label: "URL", type: "url" },
      { key: "image", label: "封面图 URL", type: "url" },
      { key: "summary", label: "简介", type: "textarea" },
      { key: "description", label: "详细描述", type: "textarea" },
    ],
  },
  radar_issues: {
    fields: [
      { key: "title", label: "标题", type: "text" },
      { key: "date", label: "日期", type: "date" },
      { key: "summary", label: "摘要", type: "textarea" },
    ],
  },
};

const LABELS: Record<AllowedTable, string> = {
  communities: "社区",
  products: "产品",
  news: "资讯",
  events: "赛事",
  tools: "工具",
  venues: "场地",
  radar_issues: "雷达条目",
};

export default async function ContentEditPage({
  params,
}: {
  params: Promise<{ table: string; id: string }>;
}) {
  let me;
  try {
    me = await requireUser("editor");
  } catch (e) {
    if (e instanceof AuthError) redirect("/admin/login");
    throw e;
  }

  const { table, id } = await params;
  if (!ALLOWED_TABLES.includes(table as AllowedTable)) notFound();

  const t = table as AllowedTable;
  const schema = SCHEMAS[t];

  const admin = getAdminClient();
  if (!admin) notFound();

  let row: Record<string, unknown> | null = null;
  if (id !== "new") {
    const { data } = await admin.from(t).select("*").eq("id", id).maybeSingle();
    row = (data ?? null) as Record<string, unknown> | null;
    if (!row) notFound();
  }

  return (
    <ContentEditForm
      table={t}
      id={id}
      label={LABELS[t]}
      fields={schema.fields}
      initial={row ?? {}}
      currentUserId={me.id}
    />
  );
}
