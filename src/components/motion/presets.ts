"use client";

import type { Variants, Transition } from "framer-motion";

/**
 * Shared motion presets for the ui-vitality-refresh change.
 * Keep entries small and tree-shakeable; consumers import named objects only.
 */

export const easeOut: Transition["ease"] = [0.16, 1, 0.3, 1];
export const easeInOut: Transition["ease"] = [0.65, 0, 0.35, 1];

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.4, ease: easeOut } },
  exit: { opacity: 0, transition: { duration: 0.2, ease: easeInOut } },
};

export const slideUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: easeOut } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2, ease: easeInOut } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.35, ease: easeOut } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.15, ease: easeInOut } },
};

export const staggerChildren: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.05,
    },
  },
};

export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: easeInOut } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15, ease: easeInOut } },
};

export const cardHover = {
  whileHover: { y: -2, transition: { duration: 0.2, ease: easeOut } },
  whileTap: { scale: 0.98, transition: { duration: 0.1 } },
};

export const buttonPress = {
  whileHover: { scale: 1.02, transition: { duration: 0.15 } },
  whileTap: { scale: 0.97, transition: { duration: 0.08 } },
};
