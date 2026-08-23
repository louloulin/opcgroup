"use client";

import { motion, useMotionValue, useTransform, animate, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

/**
 * Smoothly counts up to the target number on mount.
 * Used in hero stats and admin dashboards.
 */
export function AnimatedCounter({
  value,
  duration = 1.2,
  format = (n: number) => Math.round(n).toLocaleString(),
  className,
}: {
  value: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const motionValue = useMotionValue(0);
  const display = useTransform(motionValue, format);
  const reduce = useReducedMotion();
  const [final, setFinal] = useState<string>(format(0));

  useEffect(() => {
    if (reduce) {
      setFinal(format(value));
      return;
    }
    const controls = animate(motionValue, value, { duration, ease: [0.16, 1, 0.3, 1] });
    const unsub = display.on("change", (v) => setFinal(v));
    return () => {
      controls.stop();
      unsub();
    };
  }, [value, duration, format, motionValue, display, reduce]);

  return (
    <motion.span className={className} aria-live="polite">
      {final}
    </motion.span>
  );
}
