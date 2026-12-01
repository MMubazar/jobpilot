"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Feed" },
  { href: "/tracker", label: "Tracker" },
  { href: "/profile", label: "My CV" },
] as const;

/** Reads the URL, so it streams in after the static shell (see site-header). */
export function NavLinks() {
  return <NavList pathname={usePathname()} />;
}

export function NavList({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Main">
      <ul className="flex items-center gap-1">
        {LINKS.map(({ href, label }) => {
          const active = pathname !== null && (href === "/" ? pathname === "/" || pathname.startsWith("/jobs") : pathname.startsWith(href));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative block rounded-full px-3.5 py-1.5 text-[0.9375rem] font-semibold transition-colors duration-300 ${
                  active ? "text-paper" : "text-ink-soft hover:text-ink"
                }`}
              >
                {/* One pill that glides to whichever page you're on. */}
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-full bg-ink"
                    transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
                  />
                )}
                <span className="relative">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
