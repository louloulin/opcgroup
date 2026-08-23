"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Sparkles, Newspaper, Bot, User } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Mobile bottom bar — 5 items max (recommended).
 * Reflects the desktop mega-menu categories for visual parity.
 * Hidden on routes that have their own chrome (admin, search, chat, register).
 */
const mobileNavLinks = [
  { href: "/", label: "首页", icon: Home, exact: true },
  { href: "/community", label: "社区", icon: Sparkles },
  { href: "/news", label: "资讯", icon: Newspaper },
  { href: "/chat", label: "AI", icon: Bot },
  { href: "/dashboard", label: "我的", icon: User },
];

export function MobileNav() {
  const pathname = usePathname();

  const hiddenPaths = ["/register", "/search", "/admin", "/chat"];
  if (hiddenPaths.some((p) => pathname === p || pathname?.startsWith(p + "/"))) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur md:hidden safe-area-bottom">
      <div className="flex items-center justify-around h-14 px-1">
        {mobileNavLinks.map((link) => {
          const Icon = link.icon;
          const isActive = link.exact
            ? pathname === link.href
            : pathname === link.href || pathname?.startsWith(link.href + "/");
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-xs transition-colors",
                isActive
                  ? "text-primary font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("h-5 w-5", isActive && "fill-current")} />
              <span>{link.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
