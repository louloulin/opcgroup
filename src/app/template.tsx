import type { ReactNode } from "react";
import { PageTransition } from "@/components/motion/page-transition";

/**
 * Next.js template.tsx re-mounts on every navigation.
 * Used here so the AnimatePresence inside PageTransition can
 * capture route enter/exit animations.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
