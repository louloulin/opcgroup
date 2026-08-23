"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { AnimatedCounter } from "@/components/motion/animated-counter";

/**
 * StatCard — admin dashboard KPI tile with stagger entrance + count-up number.
 */
export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "default",
  index = 0,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "success" | "warn" | "danger";
  index?: number;
}) {
  const toneRing = {
    default: "ring-1 ring-border/50",
    success: "ring-1 ring-[var(--brand-accent-500)]/30",
    warn: "ring-1 ring-amber-500/30",
    danger: "ring-1 ring-red-500/30",
  }[tone];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.4,
        delay: index * 0.06,
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{ y: -2, transition: { duration: 0.15 } }}
      className={`relative overflow-hidden p-5 rounded-2xl bg-card border ${toneRing} card-hover`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <span className="text-[var(--brand-500)]">{icon}</span>
      </div>
      <div className="text-3xl font-bold tabular-nums bg-gradient-to-r from-[var(--brand-500)] to-[var(--brand-700)] bg-clip-text text-transparent">
        <AnimatedCounter value={value} format={(n) => Math.round(n).toLocaleString()} />
      </div>
      {hint ? <div className="mt-2 text-xs text-muted-foreground">{hint}</div> : null}
    </motion.div>
  );
}
