import "server-only";
import { SOURCES } from "./sources";
import { insertJobs, recordScrapeRun } from "./repo/jobs";
import { getProfile } from "./repo/profile";
import type { ScrapedJob } from "./types";

export interface ScrapeSummary {
  found: number;
  inserted: number;
  errors: string[];
  durationMs: number;
}

/** Postings older than this are noise for an active search. */
const MAX_AGE_DAYS = 45;

/**
 * Runs every source concurrently. One board being down never fails the run —
 * its error is recorded and the rest still land in the database.
 */
export async function runScrape(): Promise<ScrapeSummary> {
  const started = Date.now();
  const startedAt = new Date(started).toISOString();
  const { keywords } = getProfile();

  const results = await Promise.allSettled(SOURCES.map((s) => s.fetchJobs(keywords)));

  const cutoff = started - MAX_AGE_DAYS * 86_400_000;
  const jobs: ScrapedJob[] = [];
  const errors: string[] = [];

  results.forEach((r, i) => {
    if (r.status === "fulfilled") {
      jobs.push(...r.value.filter((j) => new Date(j.postedAt).getTime() >= cutoff));
    } else {
      errors.push(r.reason instanceof Error ? r.reason.message : `${SOURCES[i].id}: failed`);
    }
  });

  const inserted = insertJobs(jobs);
  recordScrapeRun({ startedAt, found: jobs.length, inserted, errors });

  return { found: jobs.length, inserted, errors, durationMs: Date.now() - started };
}
