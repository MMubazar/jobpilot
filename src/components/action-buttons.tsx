"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { scanBoards, scoreNewest } from "@/app/actions";
import { setScanning } from "./motion/scan-signal";

type Feedback = { tone: "ok" | "error"; text: string } | null;

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  return (
    <p role="status" aria-live="polite" className="min-h-[1.5rem] text-sm">
      <AnimatePresence mode="wait" initial={false}>
        {feedback && (
          <motion.span
            key={feedback.text}
            className={`block ${feedback.tone === "error" ? "text-danger" : "text-ink-soft"}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, x: feedback.tone === "error" ? [0, -6, 5, -3, 0] : 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }}
            transition={{ duration: 0.35, x: { duration: 0.4 } }}
          >
            {feedback.text}
          </motion.span>
        )}
      </AnimatePresence>
    </p>
  );
}

export function HuntActions({ aiReady, hasCv }: { aiReady: boolean; hasCv: boolean }) {
  const [scanning, startScan] = useTransition();
  const [scoring, startScore] = useTransition();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [haul, setHaul] = useState<{ n: number; at: number } | null>(null);

  const scan = () =>
    startScan(async () => {
      setFeedback(null);
      setScanning(true);
      const res = await scanBoards().finally(() => setScanning(false));
      if (!res.ok) return setFeedback({ tone: "error", text: res.error });
      const { found, inserted, errors } = res.data;
      if (inserted) setHaul({ n: inserted, at: Date.now() });
      setFeedback({
        tone: "ok",
        text:
          (inserted
            ? `Added ${inserted} new posting${inserted === 1 ? "" : "s"} from ${found} matches.`
            : `No new postings. All ${found} matches were already in your feed.`) +
          (errors.length ? ` ${errors.length} board${errors.length === 1 ? "" : "s"} didn't respond.` : ""),
      });
    });

  const score = () =>
    startScore(async () => {
      setFeedback(null);
      const res = await scoreNewest(10);
      if (!res.ok) return setFeedback({ tone: "error", text: res.error });
      const { scored, failed } = res.data;
      setFeedback({
        tone: "ok",
        text:
          scored === 0 && failed === 0
            ? "Every posting is already scored."
            : `Scored ${scored} posting${scored === 1 ? "" : "s"}${failed ? `, ${failed} failed` : ""}.`,
      });
    });

  const scoreDisabledReason = !aiReady
    ? "Add ANTHROPIC_API_KEY to .env.local to score jobs."
    : !hasCv
      ? "Add your CV on the My CV page to score jobs."
      : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2.5">
        <motion.button
          type="button"
          className="btn btn-blaze relative"
          onClick={scan}
          disabled={scanning || scoring}
          whileTap={{ scale: 0.95 }}
        >
          {scanning ? <Spinner /> : null}
          {scanning ? "Scanning boards…" : "Scan job boards"}
          <AnimatePresence>
            {haul && (
              <motion.span
                key={haul.at}
                aria-hidden="true"
                className="display pointer-events-none absolute -top-3 right-2 rounded-full bg-ink px-2 py-0.5 text-sm font-extrabold text-paper"
                initial={{ opacity: 0, y: 8, scale: 0.5 }}
                animate={{ opacity: [0, 1, 1, 0], y: [8, -6, -14, -30], scale: [0.5, 1.15, 1, 0.9] }}
                transition={{ duration: 2.2, times: [0, 0.15, 0.7, 1], ease: "easeOut" }}
                onAnimationComplete={() => setHaul(null)}
              >
                +{haul.n}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          className="btn"
          onClick={score}
          disabled={scanning || scoring || scoreDisabledReason !== null}
          title={scoreDisabledReason ?? undefined}
        >
          {scoring ? <Spinner /> : null}
          {scoring ? "Scoring with Claude…" : "Score 10 newest"}
        </motion.button>
      </div>
      <FeedbackLine feedback={feedback ?? (scoreDisabledReason ? { tone: "ok", text: scoreDisabledReason } : null)} />
    </div>
  );
}

export function Spinner() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="animate-spin motion-reduce:animate-none">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
