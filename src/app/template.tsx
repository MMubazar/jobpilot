"use client";

import { motion } from "motion/react";

/** Re-mounts on every navigation, so each page settles in with the same short lift. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", bounce: 0, duration: 0.45 }}>
      {children}
    </motion.div>
  );
}
