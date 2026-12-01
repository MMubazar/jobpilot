"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Server content that settles in after the headline, on load or when scrolled into view. */
export function FadeIn({
  children,
  delay = 0,
  y = 12,
  onScroll = false,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  onScroll?: boolean;
  className?: string;
}) {
  const shown = { opacity: 1, y: 0 };
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      {...(onScroll ? { whileInView: shown, viewport: { once: true, margin: "0px 0px -60px 0px" } } : { animate: shown })}
      transition={{ type: "spring", bounce: 0.15, duration: 0.7, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Children enter one after another; for short lists like strengths and gaps. */
export function StaggerList({ items, className, itemClassName }: { items: ReactNode[]; className?: string; itemClassName?: string }) {
  return (
    <motion.ul
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -40px 0px" }}
      variants={{ shown: { transition: { staggerChildren: 0.07 } } }}
    >
      {items.map((item, i) => (
        <motion.li
          key={i}
          className={itemClassName}
          variants={{ hidden: { opacity: 0, x: -10 }, shown: { opacity: 1, x: 0 } }}
          transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
        >
          {item}
        </motion.li>
      ))}
    </motion.ul>
  );
}
