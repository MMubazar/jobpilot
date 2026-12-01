import type { ScrapedJob, SourceId } from "../types";
import { getJson } from "./http";
import { htmlToText, toIso } from "../text";

/**
 * A job source turns a list of search keywords into normalised jobs.
 * Adding a board = writing one of these and registering it in SOURCES.
 * All four sources below are official public JSON APIs — no HTML scraping,
 * no auth walls, no ToS gymnastics.
 */
export interface JobSource {
  id: SourceId;
  fetchJobs(keywords: string[]): Promise<ScrapedJob[]>;
}

const lower = (s: string) => s.toLowerCase();

/** Client-side keyword filter for boards whose API has no search parameter. */
function matchesAny(job: ScrapedJob, keywords: string[]): boolean {
  if (keywords.length === 0) return true;
  const haystack = lower(`${job.title} ${job.tags.join(" ")}`);
  return keywords.some((k) => haystack.includes(lower(k)));
}

/* ───────────────────────────── Remotive ───────────────────────────── */
interface RemotiveJob {
  id: number; url: string; title: string; company_name: string; company_logo?: string;
  tags?: string[]; job_type?: string; publication_date: string;
  candidate_required_location?: string; salary?: string; description: string;
}

const remotive: JobSource = {
  id: "remotive",
  async fetchJobs(keywords) {
    const terms = keywords.length ? keywords : [""];
    const pages = await Promise.all(
      terms.map((k) =>
        getJson<{ jobs: RemotiveJob[] }>(
          "remotive",
          `https://remotive.com/api/remote-jobs?limit=50&search=${encodeURIComponent(k)}`,
        ),
      ),
    );
    return pages.flatMap((p) =>
      p.jobs.map<ScrapedJob>((j) => ({
        source: "remotive",
        externalId: String(j.id),
        title: j.title.trim(),
        company: j.company_name.trim(),
        companyLogo: j.company_logo || null,
        location: j.candidate_required_location || "Worldwide",
        remote: true,
        jobType: j.job_type?.replace(/_/g, " ") || null,
        salary: j.salary || null,
        tags: j.tags ?? [],
        url: j.url,
        description: htmlToText(j.description),
        postedAt: toIso(j.publication_date),
      })),
    );
  },
};

/* ───────────────────────────── Remote OK ──────────────────────────── */
interface RemoteOkJob {
  id?: string; position?: string; company?: string; company_logo?: string; logo?: string;
  tags?: string[]; description?: string; location?: string; salary_min?: number;
  salary_max?: number; url?: string; date?: string;
}

const remoteok: JobSource = {
  id: "remoteok",
  async fetchJobs(keywords) {
    // Remote OK's terms ask for a visible link back — the UI credits the source on every card.
    const data = await getJson<RemoteOkJob[]>("remoteok", "https://remoteok.com/api");
    const fmt = (n: number) => `$${Math.round(n / 1000)}k`;
    return data
      .filter((j): j is Required<Pick<RemoteOkJob, "id" | "position" | "company" | "url">> & RemoteOkJob =>
        Boolean(j.id && j.position && j.company && j.url),
      )
      .map<ScrapedJob>((j) => ({
        source: "remoteok",
        externalId: j.id,
        title: j.position.trim(),
        company: j.company.trim(),
        companyLogo: j.company_logo || j.logo || null,
        location: j.location || "Worldwide",
        remote: true,
        jobType: null,
        salary: j.salary_min && j.salary_max ? `${fmt(j.salary_min)} – ${fmt(j.salary_max)}` : null,
        tags: j.tags ?? [],
        url: j.url,
        description: htmlToText(j.description ?? ""),
        postedAt: toIso(j.date),
      }))
      .filter((j) => matchesAny(j, keywords));
  },
};

/* ───────────────────────────── Arbeitnow ──────────────────────────── */
interface ArbeitnowJob {
  slug: string; company_name: string; title: string; description: string; remote: boolean;
  url: string; tags: string[]; job_types: string[]; location: string; created_at: number;
}

const arbeitnow: JobSource = {
  id: "arbeitnow",
  async fetchJobs(keywords) {
    const pages = await Promise.all(
      [1, 2].map((page) =>
        getJson<{ data: ArbeitnowJob[] }>("arbeitnow", `https://www.arbeitnow.com/api/job-board-api?page=${page}`),
      ),
    );
    return pages
      .flatMap((p) => p.data)
      .map<ScrapedJob>((j) => ({
        source: "arbeitnow",
        externalId: j.slug,
        title: j.title.trim(),
        company: j.company_name.trim(),
        companyLogo: null,
        location: j.location || (j.remote ? "Remote" : ""),
        remote: j.remote,
        jobType: j.job_types[0] ?? null,
        salary: null,
        tags: j.tags,
        url: j.url,
        description: htmlToText(j.description),
        postedAt: toIso(j.created_at),
      }))
      .filter((j) => matchesAny(j, keywords));
  },
};

/* ───────────────────────────── Himalayas ──────────────────────────── */
interface HimalayasJob {
  guid: string; title: string; companyName: string; companyLogo?: string;
  employmentType?: string; minSalary?: number | null; maxSalary?: number | null;
  currency?: string | null; locationRestrictions?: string[]; categories?: string[];
  description: string; pubDate: number; applicationLink: string;
}

const himalayas: JobSource = {
  id: "himalayas",
  async fetchJobs(keywords) {
    const data = await getJson<{ jobs: HimalayasJob[] }>("himalayas", "https://himalayas.app/jobs/api?limit=100");
    return data.jobs
      .map<ScrapedJob>((j) => ({
        source: "himalayas",
        externalId: j.guid,
        title: j.title.trim(),
        company: j.companyName.trim(),
        companyLogo: j.companyLogo || null,
        location: j.locationRestrictions?.length ? j.locationRestrictions.join(", ") : "Worldwide",
        remote: true,
        jobType: j.employmentType || null,
        salary:
          j.minSalary && j.maxSalary
            ? `${j.currency ?? "USD"} ${j.minSalary.toLocaleString()} – ${j.maxSalary.toLocaleString()}`
            : null,
        tags: (j.categories ?? []).map((c) => c.replace(/-/g, " ")),
        url: j.applicationLink,
        description: htmlToText(j.description),
        postedAt: toIso(j.pubDate),
      }))
      .filter((j) => matchesAny(j, keywords));
  },
};

export const SOURCES: readonly JobSource[] = [remotive, remoteok, arbeitnow, himalayas];
