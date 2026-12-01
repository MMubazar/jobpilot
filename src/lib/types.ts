/** Pipeline stages a job moves through. Order matters: it drives the tracker board. */
export const JOB_STATUSES = [
  "new",
  "saved",
  "applied",
  "interview",
  "offer",
  "rejected",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const STATUS_LABEL: Record<JobStatus, string> = {
  new: "Spotted",
  saved: "Shortlisted",
  applied: "Applied",
  interview: "Interviewing",
  offer: "Offer",
  rejected: "Passed",
};

export const SOURCE_IDS = ["remotive", "remoteok", "arbeitnow", "himalayas"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export const SOURCE_LABEL: Record<SourceId, string> = {
  remotive: "Remotive",
  remoteok: "Remote OK",
  arbeitnow: "Arbeitnow",
  himalayas: "Himalayas",
};

/** A job as produced by a source adapter, before it is persisted. */
export interface ScrapedJob {
  source: SourceId;
  externalId: string;
  title: string;
  company: string;
  companyLogo: string | null;
  location: string;
  remote: boolean;
  jobType: string | null;
  salary: string | null;
  tags: string[];
  url: string;
  description: string; // plain text, paragraphs separated by blank lines
  postedAt: string; // ISO-8601
}

export type MatchVerdict = "strong" | "good" | "stretch" | "weak";

export interface MatchAnalysis {
  score: number;
  verdict: MatchVerdict;
  summary: string;
  strengths: string[];
  gaps: string[];
  keywordsToAdd: string[];
}

/** A persisted job row, shaped for the UI. */
export interface Job extends ScrapedJob {
  id: number;
  status: JobStatus;
  statusUpdatedAt: string | null;
  notes: string;
  scrapedAt: string;
  match: MatchAnalysis | null;
  matchedAt: string | null;
}

export type DocumentKind = "cv" | "cover_letter";

export interface JobDocument {
  id: number;
  jobId: number;
  kind: DocumentKind;
  content: string; // markdown
  createdAt: string;
}

export interface Profile {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: string;
  cvText: string;
  keywords: string[];
  updatedAt: string | null;
}

/** Uniform result type for server actions — never throw across the network boundary. */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };
