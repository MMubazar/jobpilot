"use client";

import Link from "next/link";
import { LayoutGroup, motion, useDragControls, type PanInfo } from "motion/react";
import { useOptimistic, useState, useTransition } from "react";
import { moveJob } from "@/app/actions";
import { StatusSelect } from "./job-controls";
import { ScoreBlaze } from "./score-blaze";
import { relativeTime } from "@/lib/text";
import { STATUS_LABEL, type Job, type JobStatus } from "@/lib/types";

/** The trail, in order. "Passed" sits apart because it's an exit, not a step. */
const STAGES: { status: JobStatus; hint: string }[] = [
  { status: "saved", hint: "Worth applying to" },
  { status: "applied", hint: "Waiting to hear back" },
  { status: "interview", hint: "In conversation" },
  { status: "offer", hint: "Decide and negotiate" },
];

type Move = { id: number; status: JobStatus };
type DragApi = {
  onDrag: (info: PanInfo) => void;
  onDrop: (job: Job, info: PanInfo) => void;
  onStart: () => void;
};

/**
 * Kanban for the job hunt. Grab a card by its grip and drop it on another stage;
 * the card glides there at once (optimistic) while the move saves in the background.
 * Keyboard and screen-reader users change stages with each card's Stage menu.
 */
export function TrackerBoard({ jobs }: { jobs: Job[] }) {
  const [board, applyMove] = useOptimistic(jobs, (state, move: Move) =>
    state.map((j) => (j.id === move.id ? { ...j, status: move.status, statusUpdatedAt: new Date().toISOString() } : j)),
  );
  const [, start] = useTransition();
  const [dragging, setDragging] = useState(false);
  const [target, setTarget] = useState<JobStatus | null>(null);

  /** Drop zones are found by their data attribute at drag time, so layout shifts never leave stale rects. */
  const zoneAt = (info: PanInfo): JobStatus | null => {
    const x = info.point.x - window.scrollX;
    const y = info.point.y - window.scrollY;
    for (const el of document.querySelectorAll<HTMLElement>("[data-drop-stage]")) {
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el.dataset.dropStage as JobStatus;
    }
    return null;
  };

  const drag: DragApi = {
    onStart: () => setDragging(true),
    onDrag: (info) => {
      const next = zoneAt(info);
      setTarget((cur) => (cur === next ? cur : next));
    },
    onDrop: (job, info) => {
      const to = zoneAt(info);
      setDragging(false);
      setTarget(null);
      if (!to || to === job.status) return;
      start(async () => {
        applyMove({ id: job.id, status: to });
        await moveJob(job.id, to);
      });
    },
  };

  const by = (s: JobStatus) => board.filter((j) => j.status === s);
  const passed = by("rejected");

  return (
    <LayoutGroup>
      <ol className="stagger-in mt-10 grid gap-x-5 gap-y-10 md:grid-cols-2 xl:grid-cols-4">
        {STAGES.map(({ status, hint }, i) => {
          const items = by(status);
          const over = target === status;
          return (
            <li key={status} aria-labelledby={`stage-${status}`}>
              <div className="flex items-baseline gap-3 border-b-[1.5px] border-ink pb-2">
                <span className="display text-[2.25rem] font-extrabold text-blaze-ink" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h2 id={`stage-${status}`} className="font-bold">
                    {STATUS_LABEL[status]}{" "}
                    <motion.span
                      key={items.length}
                      className="inline-block font-normal text-ink-faint"
                      initial={{ scale: 1.6, color: "var(--blaze)" }}
                      animate={{ scale: 1, color: "var(--ink-faint)" }}
                    >
                      ({items.length})
                    </motion.span>
                  </h2>
                  <p className="text-sm text-ink-faint">{hint}</p>
                </div>
              </div>
              <ul
                data-drop-stage={status}
                className={`mt-3 min-h-28 space-y-3 rounded-2xl p-1.5 transition-colors duration-200 ${
                  over
                    ? "bg-paper-sunk outline-2 outline-offset-2 outline-blaze outline-dashed"
                    : dragging
                      ? "outline-1 outline-line outline-dashed"
                      : ""
                }`}
              >
                {items.map((job) => (
                  <TrackerCard key={job.id} job={job} drag={drag} />
                ))}
                {items.length === 0 && <li className="px-2 py-4 text-sm text-ink-faint">{dragging ? "Drop here" : "Empty"}</li>}
              </ul>
            </li>
          );
        })}
      </ol>

      {(passed.length > 0 || dragging) && (
        <section className="mt-14" aria-labelledby="passed-heading">
          <h2 id="passed-heading" className="font-bold text-ink-soft">
            Passed ({passed.length})
          </h2>
          <ul
            data-drop-stage="rejected"
            className={`mt-3 grid min-h-20 gap-3 rounded-2xl p-1.5 transition-colors md:grid-cols-2 xl:grid-cols-4 ${
              target === "rejected"
                ? "bg-paper-sunk outline-2 outline-offset-2 outline-blaze outline-dashed"
                : dragging
                  ? "outline-1 outline-line outline-dashed"
                  : ""
            }`}
          >
            {passed.map((job) => (
              <TrackerCard key={job.id} job={job} drag={drag} faded />
            ))}
            {passed.length === 0 && <li className="px-2 py-4 text-sm text-ink-faint">Drop here to pass on a job</li>}
          </ul>
        </section>
      )}
    </LayoutGroup>
  );
}

function TrackerCard({ job, drag, faded = false }: { job: Job; drag: DragApi; faded?: boolean }) {
  const controls = useDragControls();
  return (
    <motion.li
      layout
      layoutId={`track-${job.id}`}
      drag
      dragControls={controls}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={0.9}
      onDragStart={drag.onStart}
      onDrag={(_, info) => drag.onDrag(info)}
      onDragEnd={(_, info) => drag.onDrop(job, info)}
      // A card that changes stage is a new element in another column; layoutId carries it across.
      initial={false}
      animate={{ opacity: faded ? 0.75 : 1 }}
      whileDrag={{ scale: 1.05, rotate: -2.5, zIndex: 50, boxShadow: "8px 10px 0 var(--ink)", cursor: "grabbing" }}
      transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
      className="relative rounded-xl border-[1.5px] border-line bg-paper-raised p-3.5"
    >
      <div className="flex gap-3">
        <ScoreBlaze match={job.match} size={40} />
        <div className="min-w-0 flex-1">
          <Link href={`/jobs/${job.id}`} className="font-bold leading-snug hover:underline hover:underline-offset-4">
            {job.title}
          </Link>
          <p className="truncate text-sm text-ink-soft">{job.company}</p>
        </div>
        <button
          type="button"
          aria-label={`Drag ${job.title} to another stage`}
          title="Drag to another stage"
          onPointerDown={(e) => controls.start(e)}
          className="-mt-1 -mr-1 grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-md text-ink-faint hover:bg-paper-sunk hover:text-ink active:cursor-grabbing"
        >
          <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true" fill="currentColor">
            {[2, 8, 14].flatMap((cy) => [
              <circle key={`a${cy}`} cx="2.5" cy={cy} r="1.5" />,
              <circle key={`b${cy}`} cx="7.5" cy={cy} r="1.5" />,
            ])}
          </svg>
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <StatusSelect jobId={job.id} status={job.status} />
        <span className="text-xs whitespace-nowrap text-ink-faint">{relativeTime(job.statusUpdatedAt ?? job.scrapedAt)}</span>
      </div>
    </motion.li>
  );
}
