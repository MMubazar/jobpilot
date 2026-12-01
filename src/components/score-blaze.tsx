"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { usePrefersReducedMotion } from "./motion/use-reduced-motion";
import { useEffect, useRef } from "react";
import type { MatchAnalysis } from "@/lib/types";

/**
 * Match score as a painted trail blaze with an arc gauge around it.
 * On first sight the arc sweeps to the score while the number climbs with it.
 * Unscored jobs show an empty dashed blaze so the feed scans evenly.
 */
export function ScoreBlaze({ match, size = 56 }: { match: MatchAnalysis | null; size?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -40px 0px" });
  const reduce = usePrefersReducedMotion();
  const score = match?.score ?? 0;

  // Always start from 0 so server and client render the same number; the effect jumps straight to the score under reduced motion.
  const progress = useMotionValue(0);
  const label = useTransform(progress, (v) => Math.round(v).toString());
  const arc = useTransform(progress, (v) => v / 100);

  useEffect(() => {
    if (!match || !inView) return;
    const controls = animate(progress, score, reduce ? { duration: 0 } : { duration: 1.2, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [match, inView, score, reduce, progress]);

  const tone = !match
    ? { ring: "var(--line)", fill: "transparent", text: "var(--ink-faint)" }
    : score >= 75
      ? { ring: "var(--blaze)", fill: "var(--blaze)", text: "var(--on-blaze)" }
      : score >= 55
        ? { ring: "var(--moss)", fill: "var(--moss)", text: "var(--paper)" }
        : { ring: "var(--ink-faint)", fill: "var(--paper-sunk)", text: "var(--ink-soft)" };

  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 56 56"
      role="img"
      aria-label={match ? `Match score ${score} out of 100` : "Not scored yet"}
      className="shrink-0"
    >
      <circle cx="28" cy="28" r="24" fill="none" stroke="var(--line)" strokeWidth="3" strokeDasharray={match ? undefined : "3 4"} />
      {match && (
        <motion.circle
          cx="28"
          cy="28"
          r="24"
          fill="none"
          stroke={tone.ring}
          strokeWidth="3"
          strokeLinecap="round"
          transform="rotate(-90 28 28)"
          style={{ pathLength: arc }}
        />
      )}
      {/* Fill paints upward once seen. Pure CSS, so reduced-motion users never see it hidden. */}
      <rect
        x="17"
        y="13"
        width="22"
        height="30"
        rx="4"
        fill={tone.fill}
        stroke={match ? "none" : "var(--line)"}
        strokeDasharray="3 3"
        className={match ? "blaze-fill" : undefined}
        data-shown={inView || undefined}
      />
      <motion.text
        x="28"
        y="33"
        textAnchor="middle"
        fontSize={match ? 15 : 14}
        fontWeight={800}
        fill={tone.text}
        style={{ fontFamily: "var(--font-bricolage)", fontVariationSettings: '"wdth" 75' }}
      >
        {match ? label : "?"}
      </motion.text>
    </svg>
  );
}
