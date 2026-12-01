"use client";

import { useAutoAnimate } from "@formkit/auto-animate/react";
import { useEffect, useState, type ReactNode } from "react";

/**
 * List that animates its own changes. On first paint, rows rise in a short
 * stagger (pure CSS, so server-rendered rows never flash). After that,
 * AutoAnimate takes over: rows added, removed or reordered by a filter or a
 * search glide into place instead of jumping.
 */
export function AnimatedList({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [parent] = useAutoAnimate<HTMLUListElement>({ duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  const [entering, setEntering] = useState(true);

  useEffect(() => {
    // Drop the entrance class once it has played, so later rows don't replay it.
    const t = setTimeout(() => setEntering(false), 1400);
    return () => clearTimeout(t);
  }, []);

  return (
    <ul ref={parent} className={`${entering ? "stagger-in" : ""} ${className}`}>
      {children}
    </ul>
  );
}
