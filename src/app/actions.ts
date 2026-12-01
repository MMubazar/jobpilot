"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { analyseMatch } from "@/lib/ai/match";
import { generateDocument } from "@/lib/ai/tailor";
import { toUserMessage } from "@/lib/ai/claude";
import { getJob, listJobs, saveDocument, saveMatch, setJobNotes, setJobStatus } from "@/lib/repo/jobs";
import { getProfile, hasCv, updateProfile } from "@/lib/repo/profile";
import { runScrape, type ScrapeSummary } from "@/lib/scrape";
import { JOB_STATUSES, type ActionResult, type DocumentKind, type MatchAnalysis } from "@/lib/types";

const JobId = z.coerce.number().int().positive();
const NEED_CV = "Add your CV on the My CV page first. Claude scores and writes against it.";

/* ───────────────────────────── Scraping ───────────────────────────── */

export async function scanBoards(): Promise<ActionResult<ScrapeSummary>> {
  try {
    const summary = await runScrape();
    refresh();
    if (summary.found === 0 && summary.errors.length) {
      return { ok: false, error: `Every board failed to respond. ${summary.errors[0]}` };
    }
    return { ok: true, data: summary };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "The scan stopped unexpectedly. Check the server logs." };
  }
}

/* ───────────────────────────── AI: matching ───────────────────────── */

export async function scoreJob(rawId: number): Promise<ActionResult<MatchAnalysis>> {
  const id = JobId.parse(rawId);
  const job = getJob(id);
  if (!job) return { ok: false, error: "This job no longer exists." };
  const profile = getProfile();
  if (!hasCv(profile)) return { ok: false, error: NEED_CV };

  try {
    const match = await analyseMatch(job, profile);
    saveMatch(id, match);
    refresh();
    return { ok: true, data: match };
  } catch (err) {
    return { ok: false, error: toUserMessage(err) };
  }
}

/** Scores the newest unscored postings, three at a time to respect rate limits. */
export async function scoreNewest(count = 10): Promise<ActionResult<{ scored: number; failed: number }>> {
  const profile = getProfile();
  if (!hasCv(profile)) return { ok: false, error: NEED_CV };

  const pending = listJobs({ status: "active", limit: 200 })
    .jobs.filter((j) => !j.match)
    .slice(0, Math.min(Math.max(count, 1), 25));
  if (pending.length === 0) return { ok: true, data: { scored: 0, failed: 0 } };

  let scored = 0;
  let firstError: unknown = null;
  for (let i = 0; i < pending.length; i += 3) {
    const batch = pending.slice(i, i + 3);
    const results = await Promise.allSettled(batch.map((job) => analyseMatch(job, profile)));
    results.forEach((r, j) => {
      if (r.status === "fulfilled") {
        saveMatch(batch[j].id, r.value);
        scored++;
      } else {
        firstError ??= r.reason;
      }
    });
    // A bad key or empty balance fails every call; stop instead of burning through the list.
    if (scored === 0 && firstError) break;
  }

  refresh();
  if (scored === 0 && firstError) return { ok: false, error: toUserMessage(firstError) };
  return { ok: true, data: { scored, failed: pending.length - scored } };
}

/* ───────────────────────────── AI: documents ──────────────────────── */

const Kind = z.enum(["cv", "cover_letter"]);

export async function writeDocument(rawId: number, rawKind: DocumentKind): Promise<ActionResult<string>> {
  const id = JobId.parse(rawId);
  const kind = Kind.parse(rawKind);
  const job = getJob(id);
  if (!job) return { ok: false, error: "This job no longer exists." };
  const profile = getProfile();
  if (!hasCv(profile)) return { ok: false, error: NEED_CV };

  try {
    const content = await generateDocument(kind, job, profile);
    saveDocument(id, kind, content);
    refresh();
    return { ok: true, data: content };
  } catch (err) {
    return { ok: false, error: toUserMessage(err) };
  }
}

/* ───────────────────────────── Tracker ────────────────────────────── */

export async function moveJob(rawId: number, rawStatus: string): Promise<ActionResult> {
  const id = JobId.parse(rawId);
  const status = z.enum(JOB_STATUSES).parse(rawStatus);
  setJobStatus(id, status);
  refresh();
  return { ok: true, data: undefined };
}

export async function saveNotes(rawId: number, notes: string): Promise<ActionResult> {
  setJobNotes(JobId.parse(rawId), z.string().max(5000).parse(notes));
  return { ok: true, data: undefined };
}

/* ───────────────────────────── Profile ────────────────────────────── */

const ProfileForm = z.object({
  fullName: z.string().trim().max(120),
  headline: z.string().trim().max(200),
  email: z.string().trim().max(200),
  phone: z.string().trim().max(60),
  location: z.string().trim().max(120),
  links: z.string().trim().max(500),
  cvText: z.string().trim().max(40_000, "That CV is very long. Trim it below 40,000 characters."),
  keywords: z
    .string()
    .transform((s) => [...new Set(s.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean))].slice(0, 8)),
});

export async function saveProfile(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = ProfileForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form fields." };
  updateProfile(parsed.data);
  refresh();
  return { ok: true, data: undefined };
}

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export async function extractCvText(form: FormData): Promise<ActionResult<string>> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a PDF or text file." };
  if (file.size > MAX_PDF_BYTES) return { ok: false, error: "That file is over 5 MB. Export a lighter PDF." };

  try {
    if (file.type === "text/plain" || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
      return { ok: true, data: (await file.text()).trim() };
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return { ok: false, error: "Upload a PDF, .txt or .md file." };
    }
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: true });
    const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (clean.length < 100) {
      return { ok: false, error: "That PDF has almost no selectable text (it may be a scan). Paste your CV instead." };
    }
    return { ok: true, data: clean };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Couldn't read that PDF. Paste your CV text instead." };
  }
}
