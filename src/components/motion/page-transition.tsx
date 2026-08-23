"use client";

import { AnimatePresence, motion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { pageTransition } from "./presets";

/**
 * Page-level transition wrapper used by src/app/template.tsx.
 * Uses AnimatePresence + pathname as key so route changes animate.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        variants={pageTransition}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="min-h-[calc(100dvh-var(--header-h,4rem))]"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
