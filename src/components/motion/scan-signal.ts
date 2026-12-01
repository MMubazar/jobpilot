"use client";

import { useSyncExternalStore } from "react";

/**
 * A tiny shared flag: "a board scan is running". The scan button sets it and the
 * summit map listens, so the map can sweep like radar without prop drilling
 * across the server-rendered hero.
 */
let scanning = false;
const listeners = new Set<() => void>();

export function setScanning(next: boolean) {
  if (next === scanning) return;
  scanning = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useScanning() {
  return useSyncExternalStore(
    subscribe,
    () => scanning,
    () => false,
  );
}
