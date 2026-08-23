"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/components/footer";

/**
 * Wraps the marketing Footer and skips it for routes that have their own chrome
 * (currently the admin sidebar at /admin/*). Mounted once in the root layout
 * so the home page and other top-level pages (chat, agents, events, tools,
 * venues, register) also get the site footer.
 */
export function ConditionalFooter({ excludePrefixes = ["/admin"] }: { excludePrefixes?: string[] }) {
  const pathname = usePathname();
  const excluded = excludePrefixes.some((p) => pathname === p || pathname?.startsWith(p + "/"));
  if (excluded) return null;
  return <Footer />;
}
