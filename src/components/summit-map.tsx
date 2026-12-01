"use client";

import Link from "next/link";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { usePrefersReducedMotion } from "./motion/use-reduced-motion";
import { useState, type ReactNode } from "react";
import type { Job } from "@/lib/types";
import { useScanning } from "./motion/scan-signal";

/**
 * Topographic "summit" of the search. Contour rings are match-score levels:
 * the closer a pin sits to the peak, the better the job fits the CV.
 *
 * Motion, in one orchestrated sequence: rings survey themselves outside-in, then
 * pins drop onto the terrain. The pointer tilts the map and shifts each ring by
 * its height, so the summit reads in depth. While a scan runs, a radar beam sweeps it.
 */

const W = 640;
const H = 440;
const CX = 330;
const CY = 222;
const R = 280; // radius of score 0
const LEVELS = [90, 80, 70, 60, 50, 40, 30, 20, 10];
const LABELLED = [75, 50, 25];
const MAX_SHIFT = 16; // viewBox units the summit moves at full pointer deflection

/** Organic, repeatable distortion so rings read as terrain rather than a target. */
function wobble(theta: number, level: number): number {
  const k = level / 10;
  return 1 + 0.09 * Math.sin(3 * theta + k * 0.55) + 0.05 * Math.sin(5 * theta + 1.7 + k * 0.9) + 0.03 * Math.cos(2 * theta - k);
}

function point(score: number, theta: number): [number, number] {
  const r = ((100 - score) / 100) * R * wobble(theta, score);
  return [CX + r * Math.cos(theta), CY + r * Math.sin(theta) * 0.7];
}

/** Closed Catmull–Rom spline through sampled points, emitted as cubic Béziers. */
function ringPath(level: number, samples = 64): string {
  const pts = Array.from({ length: samples }, (_, i) => point(level, (i / samples) * Math.PI * 2));
  const at = (i: number) => pts[(i + samples) % samples];
  let d = `M${at(0)[0].toFixed(1)},${at(0)[1].toFixed(1)}`;
  for (let i = 0; i < samples; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

// Terrain never changes, so trace it once per module load, not per render.
const RINGS = LEVELS.map((level) => ({ level, d: ringPath(level) }));
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const RINGS_DRAWN_AT = 0.25 + LEVELS.length * 0.07 + 0.5;

function pinColor(score: number) {
  if (score >= 75) return "var(--blaze)";
  if (score >= 55) return "var(--moss)";
  return "var(--ink-faint)";
}

type MapJob = Pick<Job, "id" | "title" | "company" | "match">;
type Hovered = { job: MapJob; score: number; x: number; y: number } | null;

export function SummitMap({ jobs }: { jobs: MapJob[] }) {
  const reduce = usePrefersReducedMotion();
  const scanning = useScanning();
  const [hovered, setHovered] = useState<Hovered>(null);

  // Pointer position in [-1, 1], smoothed by springs so the terrain drifts rather than snaps.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 120, damping: 20, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 120, damping: 20, mass: 0.6 });
  const rotateY = useTransform(sx, (v) => v * 7);
  const rotateX = useTransform(sy, (v) => v * -6);

  const pins = jobs
    .filter((j) => j.match)
    .slice(0, 40)
    .map((job) => {
      const score = job.match!.score;
      const theta = (job.id * GOLDEN_ANGLE) % (Math.PI * 2);
      const [x, y] = point(Math.min(score, 97), theta);
      return { job, score, x, y };
    });

  return (
    <motion.div
      className="relative"
      style={reduce ? undefined : { rotateX, rotateY, transformPerspective: 1100 }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        px.set(((e.clientX - box.left) / box.width) * 2 - 1);
        py.set(((e.clientY - box.top) / box.height) * 2 - 1);
      }}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="group"
        aria-label={`Match map: ${pins.length} scored jobs. Pins nearer the peak fit your CV better.`}
      >
        {RINGS.map(({ level, d }, k) => (
          <Layer key={level} height={level} sx={sx} sy={sy}>
            <motion.path
              d={d}
              fill="none"
              stroke="var(--contour)"
              strokeWidth={level % 20 === 10 ? 1.6 : 1}
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={
                scanning && !reduce
                  ? { pathLength: 1, opacity: [1, 0.35, 1], transition: { opacity: { duration: 1.4, repeat: Infinity, delay: k * 0.09 } } }
                  : { pathLength: 1, opacity: 1 }
              }
              // Outer rings first: the survey closes in on the summit.
              transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.25 + (LEVELS.length - 1 - k) * 0.07 }}
            />
          </Layer>
        ))}

        {LABELLED.map((level) => {
          const [x, y] = point(level, 0.32);
          return (
            <Layer key={level} height={level} sx={sx} sy={sy}>
              <motion.text
                x={x + 4}
                y={y}
                fontSize="12"
                fill="var(--ink-faint)"
                fontWeight={600}
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: RINGS_DRAWN_AT - 0.3, duration: 0.4 }}
              >
                {level}
              </motion.text>
            </Layer>
          );
        })}

        <AnimatePresence>{scanning && !reduce && <RadarSweep key="radar" />}</AnimatePresence>

        <Layer height={100} sx={sx} sy={sy}>
          <g aria-hidden="true">
            <motion.ellipse
              cx={CX}
              cy={CY}
              rx={10}
              ry={7}
              fill="none"
              stroke="var(--blaze)"
              strokeWidth={1.5}
              initial={{ scale: 1, opacity: 0 }}
              animate={reduce ? { scale: 1, opacity: 0 } : { scale: [1, 4], opacity: [0.7, 0] }}
              transition={reduce ? { duration: 0 } : { duration: 2.6, repeat: Infinity, ease: "easeOut", delay: RINGS_DRAWN_AT }}
            />
            <motion.path
              d={`M${CX - 9},${CY + 6} L${CX},${CY - 9} L${CX + 9},${CY + 6} Z`}
              fill="var(--ink)"
              initial={reduce ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", bounce: 0.5, duration: 0.6, delay: RINGS_DRAWN_AT - 0.2 }}
            />
            <text x={CX} y={CY + 24} textAnchor="middle" fontSize="12.5" fill="var(--ink-soft)" fontWeight={600}>
              perfect fit
            </text>
          </g>
        </Layer>

        {pins.map(({ job, score, x, y }, i) => (
          <Layer key={job.id} height={score} sx={sx} sy={sy}>
            <Link
              href={`/jobs/${job.id}`}
              aria-label={`${score}: ${job.title} at ${job.company}`}
              onPointerEnter={() => setHovered({ job, score, x, y })}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered({ job, score, x, y })}
              onBlur={() => setHovered(null)}
              className="outline-none"
            >
              {/* Larger invisible hit area: pins are small, fingers aren't. */}
              <circle cx={x} cy={y} r={14} fill="transparent" />
              <motion.rect
                x={x - 5}
                y={y - 8}
                width={10}
                height={16}
                rx={2.5}
                fill={pinColor(score)}
                stroke={hovered?.job.id === job.id ? "var(--ink)" : "var(--paper)"}
                strokeWidth={1.5}
                initial={reduce ? false : { y: -26, opacity: 0, scale: 0.4 }}
                animate={{ y: 0, opacity: 1, scale: hovered?.job.id === job.id ? 1.5 : 1 }}
                transition={{
                  default: { type: "spring", bounce: 0.55, duration: 0.7, delay: RINGS_DRAWN_AT + i * 0.04 },
                  scale: { type: "spring", bounce: 0.45, duration: 0.35 },
                }}
              />
            </Link>
          </Layer>
        ))}
      </svg>

      <AnimatePresence>
        {hovered && (
          <motion.div
            key={hovered.job.id}
            role="tooltip"
            className="pointer-events-none absolute z-10 w-max max-w-[16rem] rounded-xl border-[1.5px] border-ink bg-paper-raised px-3 py-2 text-sm shadow-[4px_4px_0_var(--ink)]"
            style={{
              left: `${(hovered.x / W) * 100}%`,
              top: `${(hovered.y / H) * 100}%`,
              translateX: "-50%",
              translateY: "calc(-100% - 18px)",
            }}
            initial={{ opacity: 0, scale: 0.9, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.12 } }}
            transition={{ type: "spring", bounce: 0.3, duration: 0.35 }}
          >
            <span className="display mr-1.5 text-lg font-extrabold text-blaze-ink">{hovered.score}</span>
            <span className="font-semibold">{hovered.job.title}</span>
            <span className="block text-ink-soft">{hovered.job.company}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Shifts its children with the pointer in proportion to their height on the mountain. */
function Layer({ height, sx, sy, children }: { height: number; sx: MotionValue<number>; sy: MotionValue<number>; children: ReactNode }) {
  const depth = (height / 100) * MAX_SHIFT;
  const x = useTransform(sx, (v) => v * depth);
  const y = useTransform(sy, (v) => v * depth * 0.7);
  return <motion.g style={{ x, y }}>{children}</motion.g>;
}

/**
 * A radar beam circling the summit while boards are being scanned.
 * The transparent full-size circle centres the group's bounding box on the peak,
 * so rotation pivots there.
 */
function RadarSweep() {
  const reach = R * 1.1;
  const spread = 0.55; // radians
  const wedge = `M0,0 L${reach},0 A${reach},${reach} 0 0 0 ${reach * Math.cos(-spread)},${reach * Math.sin(-spread)} Z`;
  return (
    <motion.g
      aria-hidden="true"
      transform={`translate(${CX} ${CY}) scale(1 0.7)`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.6 } }}
    >
      <defs>
        <radialGradient id="radar-fade" cx="0" cy="0" r={reach} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--blaze)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--blaze)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <motion.g animate={{ rotate: 360 }} transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}>
        <circle r={reach} fill="transparent" />
        <path d={wedge} fill="url(#radar-fade)" />
        <line x1={0} y1={0} x2={reach} y2={0} stroke="var(--blaze)" strokeWidth={2} strokeOpacity={0.8} />
      </motion.g>
    </motion.g>
  );
}
