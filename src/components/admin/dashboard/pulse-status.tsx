"use client";

import { motion } from "framer-motion";

/**
 * PulseStatus — animated status indicator for data source / agent health.
 * Green pulse: healthy, Amber: degraded, Red: failing, Slate: idle.
 */
export function PulseStatus({
  state = "healthy",
  label,
}: {
  state?: "healthy" | "degraded" | "failing" | "idle";
  label?: string;
}) {
  const color = {
    healthy: "var(--brand-accent-500)",
    degraded: "#f59e0b",
    failing: "#ef4444",
    idle: "#64748b",
  }[state];

  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <motion.span
        aria-hidden
        className="relative inline-flex h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
        animate={{ scale: [1, 1.25, 1], opacity: [1, 0.65, 1] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <motion.span
          className="absolute inset-0 rounded-full"
          style={{ backgroundColor: color }}
          animate={{ scale: [1, 2.4], opacity: [0.45, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
        />
      </motion.span>
      {label ? <span className="text-muted-foreground">{label}</span> : null}
    </span>
  );
}
