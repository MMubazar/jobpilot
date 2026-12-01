"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { usePrefersReducedMotion } from "./use-reduced-motion";
import { useEffect, useRef } from "react";

/** A number that climbs to its value the first time it scrolls into view. */
export function CountUp({ value, duration = 1.1, className }: { value: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = usePrefersReducedMotion();
  const count = useMotionValue(0);
  const text = useTransform(count, (v) => Math.round(v).toString());

  useEffect(() => {
    if (!inView) return;
    const controls = animate(count, value, reduce ? { duration: 0 } : { duration, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [inView, value, duration, reduce, count]);

  return (
    <motion.span ref={ref} className={className} aria-label={String(value)}>
      {text}
    </motion.span>
  );
}
