"use client";

import Link from "next/link";
import { motion, type HTMLMotionProps } from "framer-motion";
import { forwardRef, type ReactNode } from "react";
import { cardHover, buttonPress } from "./presets";

/**
 * Animated Link wrapper with hover lift + tap press feedback.
 * Use in nav, cards, and CTA buttons where we want motion without re-architecting.
 */
export const MotionLink = forwardRef<HTMLAnchorElement, HTMLMotionProps<"a"> & { href: string; children: ReactNode }>(
  function MotionLink({ href, children, className, ...rest }, ref) {
    return (
      <motion.span {...cardHover} className={className}>
        <Link ref={ref as never} href={href} {...(rest as Record<string, unknown>)}>
          {children}
        </Link>
      </motion.span>
    );
  },
);

/**
 * Animated button-like wrapper for visual feedback on click.
 * Use when you do not need a real <button> with form semantics.
 */
export function MotionButton({
  children,
  onClick,
  className,
  type = "button",
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  type?: "button" | "submit";
  ariaLabel?: string;
}) {
  return (
    <motion.button
      type={type}
      aria-label={ariaLabel}
      onClick={onClick}
      className={className}
      {...buttonPress}
    >
      {children}
    </motion.button>
  );
}
