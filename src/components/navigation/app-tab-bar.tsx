"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Home, Newspaper, ShoppingBag, Radar, MapPin } from "lucide-react";
import { hapticsSelection } from "@/lib/capacitor/bridge";

const tabs = [
  { href: "/", label: "首页", icon: Home },
  { href: "/news", label: "资讯", icon: Newspaper },
  { href: "/plaza", label: "广场", icon: ShoppingBag },
  { href: "/radar", label: "雷达", icon: Radar },
  { href: "/local", label: "同城", icon: MapPin },
];

export function AppTabBar() {
  const pathname = usePathname();

  const handleTap = () => {
    hapticsSelection();
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-t safe-area-bottom">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href));
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={handleTap}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 min-w-[64px] py-1 px-2 rounded-lg transition-colors",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon className={cn(
                "h-5 w-5 transition-transform duration-200",
                isActive && "scale-110"
              )} />
              <span className="text-[10px] font-medium">{tab.label}</span>
              {isActive && (
                <span className="absolute top-0 w-8 h-0.5 bg-primary rounded-full" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
