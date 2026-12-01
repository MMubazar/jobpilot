"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useOptimistic, useState, useTransition } from "react";
import { moveJob, saveNotes, scoreJob, writeDocument } from "@/app/actions";
import { Markdown } from "./markdown";
import { Spinner } from "./action-buttons";
import { JOB_STATUSES, STATUS_LABEL, type DocumentKind, type JobStatus } from "@/lib/types";

/* ───────────────────────────── Status ───────────────────────────── */

export function StatusSelect({ jobId, status }: { jobId: number; status: JobStatus }) {
  const [optimistic, setOptimistic] = useOptimistic(status);
  const [, start] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      Stage
      <select
        className="field w-auto"
        value={optimistic}
        onChange={(e) => {
          const next = e.target.value as JobStatus;
          start(async () => {
            setOptimistic(next);
            await moveJob(jobId, next);
          });
        }}
      >
        {JOB_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ───────────────────────────── Scoring ──────────────────────────── */

export function ScoreButton({ jobId, rescore, disabledReason }: { jobId: number; rescore: boolean; disabledReason: string | null }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        className={rescore ? "btn" : "btn btn-blaze"}
        disabled={pending || disabledReason !== null}
        title={disabledReason ?? undefined}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await scoreJob(jobId);
            if (!res.ok) setError(res.error);
          })
        }
      >
        {pending && <Spinner />}
        {pending ? "Reading the posting…" : rescore ? "Score again" : "Score my fit"}
      </button>
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-danger">
        {error ?? (disabledReason && <span className="text-ink-faint">{disabledReason}</span>)}
      </p>
    </div>
  );
}

/* ───────────────────────────── Documents ────────────────────────── */

const DOC_LABEL: Record<DocumentKind, string> = { cv: "Tailored CV", cover_letter: "Cover letter" };

export function DocumentStudio({
  jobId,
  company,
  initial,
  disabledReason,
}: {
  jobId: number;
  company: string;
  initial: Partial<Record<DocumentKind, string>>;
  disabledReason: string | null;
}) {
  const [tab, setTab] = useState<DocumentKind>("cv");
  const [docs, setDocs] = useState(initial);
  const [pendingKind, setPendingKind] = useState<DocumentKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [, start] = useTransition();
  const current = docs[tab];

  const generate = (kind: DocumentKind) =>
    start(async () => {
      setError(null);
      setPendingKind(kind);
      const res = await writeDocument(jobId, kind);
      setPendingKind(null);
      if (res.ok) setDocs((d) => ({ ...d, [kind]: res.data }));
      else setError(res.error);
    });

  const download = () => {
    if (!current) return;
    const blob = new Blob([current], { type: "text/markdown" });
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: `${tab === "cv" ? "CV" : "Cover-Letter"}-${company.replace(/[^\w]+/g, "-")}.md`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const copy = async () => {
    if (!current) return;
    await navigator.clipboard.writeText(current);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const busy = pendingKind !== null;

  return (
    <section aria-labelledby="studio-heading" className="rounded-2xl border-[1.5px] border-ink bg-paper-raised">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-[1.5px] border-ink px-4 py-3 sm:px-6">
        <h2 id="studio-heading" className="display text-[1.6rem] font-bold">
          Application kit
        </h2>
        <div role="tablist" aria-label="Documents" className="flex rounded-full border-[1.5px] border-line p-0.5">
          {(["cv", "cover_letter"] as const).map((k) => (
            <button
              key={k}
              role="tab"
              type="button"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`relative rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors duration-300 ${tab === k ? "text-paper" : "text-ink-soft hover:text-ink"}`}
            >
              {tab === k && (
                <motion.span
                  layoutId="studio-tab"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
                />
              )}
              <span className="relative">{DOC_LABEL[k]}</span>
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" className="overflow-hidden px-4 py-5 sm:px-8 sm:py-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${tab}-${current ? "doc" : "empty"}`}
            initial={{ opacity: 0, x: tab === "cv" ? -16 : 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: tab === "cv" ? 16 : -16, transition: { duration: 0.15 } }}
            transition={{ type: "spring", bounce: 0.15, duration: 0.45 }}
          >
            {current ? (
              <>
                <div className="mb-5 flex flex-wrap gap-2">
                  <Link className="btn btn-blaze" href={`/jobs/${jobId}/print/${tab}`} target="_blank">
                    Open printable PDF
                  </Link>
                  <button type="button" className="btn" onClick={copy}>
                    {copied ? "Copied" : "Copy text"}
                  </button>
                  <button type="button" className="btn" onClick={download}>
                    Download .md
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={() => generate(tab)} disabled={busy || disabledReason !== null}>
                    {pendingKind === tab && <Spinner />}
                    {pendingKind === tab ? "Rewriting…" : "Rewrite"}
                  </button>
                </div>
                <div className={`max-w-[72ch] transition-opacity ${pendingKind === tab ? "opacity-40" : ""}`}>
                  <Markdown source={current} />
                </div>
              </>
            ) : (
              <div className="max-w-[52ch] py-4">
                <p className="text-lg">
                  {tab === "cv"
                    ? "Claude rewrites your CV for this role: it reorders your experience, mirrors the posting's keywords, and never invents anything."
                    : "Claude drafts a short, specific letter that ties two proofs from your CV to what this team needs most."}
                </p>
                <button
                  type="button"
                  className="btn btn-blaze mt-5"
                  onClick={() => generate(tab)}
                  disabled={busy || disabledReason !== null}
                  title={disabledReason ?? undefined}
                >
                  {pendingKind === tab && <Spinner />}
                  {pendingKind === tab ? "Writing… this takes about a minute" : tab === "cv" ? "Write tailored CV" : "Write cover letter"}
                </button>
                {disabledReason && <p className="mt-3 text-sm text-ink-faint">{disabledReason}</p>}
                {pendingKind === tab && <WritingLines />}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-danger">
          {error}
        </p>
      </div>
    </section>
  );
}

/** While Claude drafts, lines "write" themselves across the page and start over. */
function WritingLines() {
  const widths = [92, 78, 85, 60, 88, 70];
  return (
    <div aria-hidden="true" className="mt-7 space-y-2.5">
      {widths.map((w, i) => (
        <motion.div
          key={i}
          className="h-2.5 origin-left rounded-full bg-paper-sunk"
          style={{ width: `${w}%` }}
          initial={{ scaleX: 0, opacity: 0.4 }}
          animate={{ scaleX: [0, 1, 1], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2.4, times: [0, 0.45, 1], repeat: Infinity, delay: i * 0.28, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

/* ───────────────────────────── Notes ────────────────────────────── */

export function NotesField({ jobId, initial }: { jobId: number; initial: string }) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  return (
    <label className="block">
      <span className="mb-1.5 flex justify-between text-sm font-semibold">
        Notes
        <span className="font-normal text-ink-faint" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {state !== "idle" && (
              <motion.span
                key={state}
                className={`inline-block ${state === "saved" ? "text-moss" : ""}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
              >
                {state === "saving" ? "Saving…" : "Saved ✓"}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </span>
      <textarea
        className="field min-h-28 resize-y"
        value={value}
        placeholder="Recruiter name, salary discussed, interview dates…"
        onChange={(e) => {
          setValue(e.target.value);
          setState("idle");
        }}
        onBlur={async () => {
          if (value === initial && state === "idle") return;
          setState("saving");
          await saveNotes(jobId, value);
          setState("saved");
        }}
      />
    </label>
  );
}
