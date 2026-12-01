import Link from "next/link";
import { Suspense } from "react";
import { NavLinks, NavList } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="no-print mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-8">
      <Link href="/" className="group flex items-center gap-2.5" aria-label="JobPilot home">
        <BlazeMark />
        <span className="display text-[1.7rem] font-extrabold">jobpilot</span>
      </Link>
      <Suspense fallback={<NavList pathname={null} />}>
        <NavLinks />
      </Suspense>
    </header>
  );
}

/** The trail blaze: a painted rectangle on a tree, the mark hikers follow. */
function BlazeMark() {
  return (
    <svg width="22" height="30" viewBox="0 0 22 30" aria-hidden="true" className="transition-transform group-hover:-rotate-6">
      <rect x="3" y="2" width="16" height="26" rx="3" fill="var(--blaze)" />
      <rect x="7" y="7" width="8" height="3" rx="1.5" fill="var(--on-blaze)" opacity="0.85" />
    </svg>
  );
}
