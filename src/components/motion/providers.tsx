"use client";

import "lenis/dist/lenis.css";
import { ReactLenis } from "lenis/react";
import { MotionConfig } from "motion/react";
import { usePrefersReducedMotion } from "./use-reduced-motion";
import type { ReactNode } from "react";

/**
 * App-wide motion settings.
 * - Motion skips transform and layout animation for people who ask for reduced motion.
 * - Lenis smooths wheel scrolling, and is left off entirely under reduced motion.
 *   It sits beside the children, not around them, so toggling it never remounts the page.
 */
export function MotionProviders({ children }: { children: ReactNode }) {
  const reduce = usePrefersReducedMotion();
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", bounce: 0.18, duration: 0.6 }}>
      {!reduce && <ReactLenis root options={{ lerp: 0.12, wheelMultiplier: 1 }} />}
      {children}
    </MotionConfig>
  );
}
