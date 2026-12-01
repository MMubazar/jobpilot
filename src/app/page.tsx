import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { HuntActions } from "@/components/action-buttons";
import { FeedFilters } from "@/components/feed-filters";
import { JobRow } from "@/components/job-row";
import { AnimatedList } from "@/components/motion/animated-list";
import { CountUp } from "@/components/motion/count-up";
import { FadeIn } from "@/components/motion/fade-in";
import { RevealWords } from "@/components/motion/reveal-words";
import { SummitMap } from "@/components/summit-map";
import { isAiConfigured } from "@/lib/config";
import { getStats, listJobs } from "@/lib/repo/jobs";
import { getProfile, hasCv } from "@/lib/repo/profile";
import { relativeTime } from "@/lib/text";
import { SOURCE_IDS, type SourceId } from "@/lib/types";

const PAGE_SIZE = 25;

export default function FeedPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <Suspense fallback={<HeroSkeleton />}>
        <Hero />
      </Suspense>
      <section aria-labelledby="feed-heading" className="mt-14">
        <h2 id="feed-heading" className="display mb-5 text-[2rem] font-bold">
          The feed
        </h2>
        <Suspense fallback={null}>
          <FeedFilters />
        </Suspense>
        <Suspense fallback={<ListSkeleton />}>
          <JobList searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function Hero() {
  await connection();
  const stats = getStats();
  const profile = getProfile();
  const { jobs: summitJobs } = listJobs({ status: "active", sort: "match", minScore: 0, limit: 40 });
  const keywords = profile.keywords.join(", ");

  return (
    <section className="grid items-center gap-6 pt-6 md:grid-cols-[1fr_1.1fr] md:gap-10 md:pt-10">
      <div>
        {stats.total === 0 ? (
          <>
            <h1 className="display text-[clamp(2.75rem,7vw,4.75rem)] font-extrabold">
              <RevealWords text="Nothing on the trail yet." />
            </h1>
            <FadeIn delay={0.35}>
              <p className="mt-5 max-w-[34ch] text-lg text-ink-soft">
                Scan the boards to pull in this week&apos;s remote postings for <strong className="text-ink">{keywords}</strong>.
              </p>
            </FadeIn>
          </>
        ) : (
          <>
            <h1 className="display text-[clamp(2.75rem,7vw,4.75rem)] font-extrabold">
              <RevealWords text={`${stats.freshToday} fresh ${stats.freshToday === 1 ? "lead" : "leads"} since yesterday.`} />
            </h1>
            <FadeIn delay={0.45}>
              <p className="mt-5 max-w-[38ch] text-lg text-ink-soft">
                {stats.analysed === 0
                  ? "Score them against your CV to see which ones are worth your evening."
                  : `${stats.strongMatches} of the ${stats.analysed} you've scored sit near the summit. Pins closer to the peak fit you better.`}
              </p>
            </FadeIn>
          </>
        )}

        <FadeIn delay={0.6} className="mt-7">
          <HuntActions aiReady={isAiConfigured()} hasCv={hasCv(profile)} />
        </FadeIn>

        <FadeIn delay={0.75}>
          <dl className="mt-6 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-4 text-sm">
            <div>
              <dt className="text-ink-faint">In your feed</dt>
              <dd className="text-xl font-bold">
                <CountUp value={stats.total} />
              </dd>
            </div>
            <div>
              <dt className="text-ink-faint">Applied</dt>
              <dd className="text-xl font-bold">
                <CountUp value={stats.byStatus.applied + stats.byStatus.interview + stats.byStatus.offer} />
              </dd>
            </div>
            <div>
              <dt className="text-ink-faint">Last scan</dt>
              <dd className="text-xl font-bold">{stats.lastRun ? relativeTime(stats.lastRun.finishedAt) : "never"}</dd>
            </div>
          </dl>
        </FadeIn>
      </div>

      <div className="relative -mx-4 sm:mx-0">
        <SummitMap jobs={summitJobs} />
        {stats.analysed === 0 && (
          <p className="absolute inset-x-0 bottom-2 text-center text-sm text-ink-faint">Scored jobs appear here as pins.</p>
        )}
      </div>
    </section>
  );
}

async function JobList({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const page = Math.max(1, Number(str("page")) || 1);
  const source = SOURCE_IDS.includes(str("source") as SourceId) ? (str("source") as SourceId) : undefined;

  const { jobs, total } = listJobs({
    q: str("q"),
    source,
    status: "active",
    sort: str("sort") === "match" ? "match" : "newest",
    minScore: str("strong") === "1" ? 75 : undefined,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const pages = Math.ceil(total / PAGE_SIZE);

  if (jobs.length === 0) {
    const filtered = Boolean(str("q") || source || str("strong"));
    return (
      <p className="mt-8 border-t border-line pt-8 text-ink-soft">
        {filtered
          ? "No postings match these filters. Clear the search or switch boards."
          : "Your feed is empty. Use Scan job boards above to fill it."}
      </p>
    );
  }

  const href = (p: number) => {
    const next = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string"));
    next.set("page", String(p));
    return `/?${next.toString()}`;
  };

  return (
    <>
      <p className="mt-6 mb-1 text-sm text-ink-faint">
        {total} {total === 1 ? "posting" : "postings"}
      </p>
      <AnimatedList>
        {jobs.map((job) => (
          <JobRow key={job.id} job={job} />
        ))}
      </AnimatedList>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between border-t border-line pt-5">
          {page > 1 ? (
            <Link className="btn" href={href(page - 1)} scroll={false}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-ink-faint">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link className="btn" href={href(page + 1)} scroll={false}>
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

function HeroSkeleton() {
  return (
    <div className="grid gap-10 pt-10 md:grid-cols-[1fr_1.1fr]" aria-hidden="true">
      <div className="space-y-4">
        <div className="h-16 w-4/5 animate-pulse rounded-lg bg-paper-sunk" />
        <div className="h-16 w-3/5 animate-pulse rounded-lg bg-paper-sunk" />
        <div className="h-6 w-2/3 animate-pulse rounded bg-paper-sunk" />
      </div>
      <div className="aspect-[16/11] animate-pulse rounded-2xl bg-paper-sunk" />
    </div>
  );
}

function ListSkeleton() {
  return (
    <ul className="mt-8" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <li key={i} className="flex gap-4 border-t border-line py-5">
          <div className="size-14 animate-pulse rounded-full bg-paper-sunk" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-1/2 animate-pulse rounded bg-paper-sunk" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-paper-sunk" />
          </div>
        </li>
      ))}
    </ul>
  );
}
