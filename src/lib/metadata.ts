import type { Metadata } from "next";

const SITE_NAME = "OPC Group";
const SITE_SHORT = "OPC";
const DEFAULT_DESCRIPTION =
  "国内最全的一人公司（OPC）社区信息平台 · 7 大模块（社区/广场/资讯/雷达/赛事/工具/场地）· AI Agent + 人工审核 · 数据透明可追溯";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://opc.group";
const DEFAULT_OG = "/og-default.png";

interface PageMetaInput {
  title: string;
  description?: string;
  path?: string;
  ogImage?: string;
  keywords?: string[];
  type?: "website" | "article";
  noIndex?: boolean;
}

/**
 * Build a Next.js Metadata object with consistent title template,
 * OG/Twitter cards, and canonical URL.
 *
 * Title template turns "OPC 社区" + SITE_NAME → "OPC 社区 | OPC Group".
 * Pass `noIndex` for auth / admin / draft pages.
 */
export function pageMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  path = "/",
  ogImage = DEFAULT_OG,
  keywords,
  type = "website",
  noIndex = false,
}: PageMetaInput): Metadata {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const url = new URL(path, SITE_URL).toString();
  const imageUrl = ogImage.startsWith("http") ? ogImage : new URL(ogImage, SITE_URL).toString();
  return {
    title: fullTitle,
    description,
    keywords: keywords ?? [
      "OPC", "一人公司", "独立开发者", "社区", "创业者",
      "轻创业", "联合办公", "孵化器", "AI Agent", "开源工具", "创业资讯",
    ],
    alternates: { canonical: path === "/" ? "/" : url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: fullTitle }],
      locale: "zh_CN",
      type,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [imageUrl],
    },
    robots: noIndex
      ? { index: false, follow: false, googleBot: { index: false, follow: false } }
      : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  };
}

export const siteConfig = {
  name: SITE_NAME,
  shortName: SITE_SHORT,
  description: DEFAULT_DESCRIPTION,
  url: SITE_URL,
  ogImage: DEFAULT_OG,
} as const;
