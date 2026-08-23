import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { Header } from "@/components/header";
import { MobileNav } from "@/components/mobile-nav";
import { ConditionalFooter } from "@/components/conditional-footer";
import { OrganizationJsonLd, WebsiteJsonLd } from "@/components/json-ld";
import "./globals.css";
import { CapacitorInit } from "@/components/capacitor-init";


const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://opc.group";
const OG_TITLE = "OPC Group - 一人公司社区信息平台";
const OG_DESC = "国内最全的一人公司（OPC）社区信息平台 · 7 大模块（社区/广场/资讯/雷达/赛事/工具/场地）· AI Agent + 人工审核 · 数据透明可追溯";
const OG_IMAGE = `${SITE_URL}/icon-512.png`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: OG_TITLE,
    template: "%s | OPC Group",
  },
  description: OG_DESC,
  keywords: [
    "OPC", "一人公司", "独立开发者", "社区", "创业者", "轻创业",
    "联合办公", "孵化器", "AI Agent", "开源工具", "创业资讯",
  ],
  authors: [{ name: "OPC Group" }],
  creator: "OPC Group",
  publisher: "OPC Group",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "OPC Group",
  },
  applicationName: "OPC Group",
  category: "technology",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "zh_CN",
    alternateLocale: ["en_US"],
    url: SITE_URL,
    siteName: "OPC Group",
    title: OG_TITLE,
    description: OG_DESC,
    images: [
      {
        url: OG_IMAGE,
        width: 512,
        height: 512,
        alt: "OPC Group",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: OG_TITLE,
    description: OG_DESC,
    images: [OG_IMAGE],
    creator: "@opcgroup",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  other: {
    "baidu-site-verification": "codeva-6pFFAPRpWD",
  },
  alternates: {
    canonical: SITE_URL,
    types: {
      "application/rss+xml": `${SITE_URL}/api/agents/feed`,
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-background text-foreground">
        <CapacitorInit />
        <OrganizationJsonLd />
        <WebsiteJsonLd />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Header />
          {children}
          <ConditionalFooter />
          <MobileNav />
        </ThemeProvider>
      </body>
    </html>
  );
}
