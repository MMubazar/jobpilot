"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/**
 * Reduced-motion preference that is safe to branch markup on.
 * During hydration React uses the server snapshot (false), so the first client
 * render matches the HTML exactly, then re-renders with the real preference.
 * (Motion's own hook reads the media query on the first client render, which
 * makes server and client disagree for people who prefer reduced motion.)
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
