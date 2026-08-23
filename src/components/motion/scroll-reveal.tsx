"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode, type ElementType } from "react";
import { slideUp } from "./presets";

/**
 * Reveal child content as it scrolls into the viewport.
 * Honours prefers-reduced-motion: short-circuits the animation.
 */
export function ScrollReveal({
  children,
  delay = 0,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  as?: ElementType;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setShown(true);
            io.disconnect();
            break;
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (reduce) {
    const As = as as ElementType;
    return <As ref={ref}>{children}</As>;
  }

  const As = as as ElementType;
  return (
    <As ref={ref}>
      <motion.div
        variants={slideUp}
        initial="hidden"
        animate={shown ? "visible" : "hidden"}
        transition={{ delay }}
      >
        {children}
      </motion.div>
    </As>
  );
}
