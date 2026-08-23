"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
  variant?: "slide-up" | "fade" | "slide-right";
}

export function PageTransition({ children, className, variant = "slide-up" }: PageTransitionProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const variants = {
    "slide-up": cn("opacity-0 translate-y-4", mounted && "opacity-100 translate-y-0"),
    fade: cn("opacity-0", mounted && "opacity-100"),
    "slide-right": cn("opacity-0 -translate-x-4", mounted && "opacity-100 translate-x-0"),
  };

  return (
    <div className={cn("transition-all duration-300 ease-out", variants[variant], className)}>
      {children}
    </div>
  );
}
