import "server-only";
import { getDb } from "../db";
import { fingerprint } from "../text";
import {
  JOB_STATUSES,
  type DocumentKind,
  type Job,
  type JobDocument,
  type JobStatus,
  type MatchAnalysis,
  type ScrapedJob,
  type SourceId,
} from "../types";

interface JobRow {
  id: number; source: SourceId; external_id: string; title: string; company: string;
  company_logo: string | null; location: string; remote: number; job_type: string | null;
  salary: string | null; tags: string; url: string; description: string; posted_at: string;
  scraped_at: string; status: JobStatus; status_updated_at: string | null; notes: string;
  match_json: string | null; matched_at: string | null;
}

function toJob(r: JobRow): Job {
  return {
    id: r.id,
    source: r.source,
    externalId: r.external_id,
    title: r.title,
    company: r.company,
    companyLogo: r.company_logo,
    location: r.location,
    remote: r.remote === 1,
    jobType: r.job_type,
    salary: r.salary,
    tags: JSON.parse(r.tags) as string[],
    url: r.url,
    description: r.description,
    postedAt: r.posted_at,
    scrapedAt: r.scraped_at,
    status: r.status,
    statusUpdatedAt: r.status_updated_at,
    notes: r.notes,
    match: r.match_json ? (JSON.parse(r.match_json) as MatchAnalysis) : null,
    matchedAt: r.matched_at,
  };
}

/* ─────────────────────────────── Writes ─────────────────────────────── */

/**
 * Inserts new jobs, skipping anything already known either by (source, id)
 * or by company+title fingerprint (the same role cross-posted on two boards).
 * Returns how many rows were actually inserted.
 */
export function insertJobs(jobs: ScrapedJob[]): number {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO jobs
      (source, external_id, fingerprint, title, company, company_logo, location, remote,
       job_type, salary, tags, url, description, posted_at)
    VALUES
      (@source, @externalId, @fingerprint, @title, @company, @companyLogo, @location, @remote,
       @jobType, @salary, @tags, @url, @description, @postedAt)
  `);
  return db.transaction((batch: ScrapedJob[]) => {
    let inserted = 0;
    for (const j of batch) {
      inserted += stmt.run({
        ...j,
        fingerprint: fingerprint(j.company, j.title),
        remote: j.remote ? 1 : 0,
        tags: JSON.stringify(j.tags.slice(0, 12)),
      }).changes;
    }
    return inserted;
  })(jobs);
}

export function setJobStatus(id: number, status: JobStatus): void {
  if (!JOB_STATUSES.includes(status)) throw new Error(`Unknown status: ${status}`);
  getDb()
    .prepare(`UPDATE jobs SET status = ?, status_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
    .run(status, id);
}

export function setJobNotes(id: number, notes: string): void {
  getDb().prepare(`UPDATE jobs SET notes = ? WHERE id = ?`).run(notes.slice(0, 5000), id);
}

export function saveMatch(id: number, match: MatchAnalysis): void {
  getDb()
    .prepare(
      `UPDATE jobs SET match_score = ?, match_json = ?, matched_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
    )
    .run(match.score, JSON.stringify(match), id);
}

export function saveDocument(jobId: number, kind: DocumentKind, content: string): void {
  getDb()
    .prepare(
      `INSERT INTO documents (job_id, kind, content) VALUES (?, ?, ?)
       ON CONFLICT (job_id, kind) DO UPDATE SET content = excluded.content,
         created_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
    )
    .run(jobId, kind, content);
}

export function recordScrapeRun(run: {
  startedAt: string; found: number; inserted: number; errors: string[];
}): void {
  getDb()
    .prepare(
      `INSERT INTO scrape_runs (started_at, finished_at, found, inserted, errors)
       VALUES (?, strftime('%Y-%m-%dT%H:%M:%fZ','now'), ?, ?, ?)`,
    )
    .run(run.startedAt, run.found, run.inserted, JSON.stringify(run.errors));
}

/* ─────────────────────────────── Reads ──────────────────────────────── */

export type JobSort = "newest" | "match";

export interface JobQuery {
  q?: string;
  source?: SourceId;
  status?: JobStatus | "active";
  minScore?: number;
  sort?: JobSort;
  limit?: number;
  offset?: number;
}

export function listJobs(query: JobQuery = {}): { jobs: Job[]; total: number } {
  const where: string[] = [];
  const params: Record<string, string | number> = {};

  if (query.q?.trim()) {
    where.push(`(title LIKE @q OR company LIKE @q OR tags LIKE @q OR location LIKE @q)`);
    params.q = `%${query.q.trim().replace(/[%_]/g, "")}%`;
  }
  if (query.source) {
    where.push(`source = @source`);
    params.source = query.source;
  }
  if (query.status === "active") {
    where.push(`status NOT IN ('rejected')`);
  } else if (query.status) {
    where.push(`status = @status`);
    params.status = query.status;
  }
  if (query.minScore !== undefined) {
    where.push(`match_score >= @minScore`);
    params.minScore = query.minScore;
  }

  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const order =
    query.sort === "match"
      ? `ORDER BY match_score IS NULL, match_score DESC, posted_at DESC`
      : `ORDER BY posted_at DESC`;

  const db = getDb();
  const total = (db.prepare(`SELECT COUNT(*) AS n FROM jobs ${clause}`).get(params) as { n: number }).n;
  const rows = db
    .prepare(`SELECT * FROM jobs ${clause} ${order} LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: query.limit ?? 30, offset: query.offset ?? 0 }) as JobRow[];

  return { jobs: rows.map(toJob), total };
}

export function getJob(id: number): Job | null {
  const row = getDb().prepare(`SELECT * FROM jobs WHERE id = ?`).get(id) as JobRow | undefined;
  return row ? toJob(row) : null;
}

export function listPipelineJobs(): Job[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM jobs WHERE status != 'new'
       ORDER BY COALESCE(status_updated_at, scraped_at) DESC`,
    )
    .all() as JobRow[];
  return rows.map(toJob);
}

export function getDocuments(jobId: number): Partial<Record<DocumentKind, JobDocument>> {
  const rows = getDb()
    .prepare(`SELECT id, job_id, kind, content, created_at FROM documents WHERE job_id = ?`)
    .all(jobId) as { id: number; job_id: number; kind: DocumentKind; content: string; created_at: string }[];
  return Object.fromEntries(
    rows.map((r) => [r.kind, { id: r.id, jobId: r.job_id, kind: r.kind, content: r.content, createdAt: r.created_at }]),
  );
}

export interface DashboardStats {
  total: number;
  freshToday: number;
  analysed: number;
  strongMatches: number;
  byStatus: Record<JobStatus, number>;
  lastRun: { finishedAt: string; inserted: number; errors: string[] } | null;
}

export function getStats(): DashboardStats {
  const db = getDb();
  const agg = db
    .prepare(
      `SELECT
         COUNT(*)                                                          AS total,
         SUM(posted_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day'))    AS freshToday,
         SUM(match_score IS NOT NULL)                                      AS analysed,
         SUM(match_score >= 75)                                            AS strongMatches
       FROM jobs`,
    )
    .get() as { total: number; freshToday: number | null; analysed: number | null; strongMatches: number | null };

  const byStatus = Object.fromEntries(JOB_STATUSES.map((s) => [s, 0])) as Record<JobStatus, number>;
  for (const r of db.prepare(`SELECT status, COUNT(*) AS n FROM jobs GROUP BY status`).all() as {
    status: JobStatus; n: number;
  }[]) {
    byStatus[r.status] = r.n;
  }

  const run = db
    .prepare(`SELECT finished_at, inserted, errors FROM scrape_runs ORDER BY id DESC LIMIT 1`)
    .get() as { finished_at: string; inserted: number; errors: string } | undefined;

  return {
    total: agg.total,
    freshToday: agg.freshToday ?? 0,
    analysed: agg.analysed ?? 0,
    strongMatches: agg.strongMatches ?? 0,
    byStatus,
    lastRun: run ? { finishedAt: run.finished_at, inserted: run.inserted, errors: JSON.parse(run.errors) } : null,
  };
}
