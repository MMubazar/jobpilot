import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DocumentStudio, NotesField, ScoreButton, StatusSelect } from "@/components/job-controls";
import { FadeIn, StaggerList } from "@/components/motion/fade-in";
import { RevealWords } from "@/components/motion/reveal-words";
import { ScoreBlaze } from "@/components/score-blaze";
import { isAiConfigured } from "@/lib/config";
import { getDocuments, getJob } from "@/lib/repo/jobs";
import { getProfile, hasCv } from "@/lib/repo/profile";
import { relativeTime } from "@/lib/text";
import { SOURCE_LABEL, type MatchAnalysis } from "@/lib/types";
import { connection } from "next/server";

export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  await connection();
  const job = getJob(Number((await params).id));
  return { title: job ? `${job.title} at ${job.company}` : "Job not found" };
}

export default function JobPage({ params }: PageProps<"/jobs/[id]">) {
  return (
    <Suspense fallback={<div className="mt-10 h-40 animate-pulse rounded-2xl bg-paper-sunk" />}>
      <JobDetail params={params} />
    </Suspense>
  );
}

const VERDICT_COPY: Record<MatchAnalysis["verdict"], string> = {
  strong: "Strong fit",
  good: "Good fit",
  stretch: "A stretch",
  weak: "Weak fit",
};

async function JobDetail({ params }: { params: PageProps<"/jobs/[id]">["params"] }) {
  await connection();
  const id = Number((await params).id);
  const job = Number.isInteger(id) ? getJob(id) : null;
  if (!job) notFound();

  const profile = getProfile();
  const docs = getDocuments(job.id);
  const aiBlocker = !isAiConfigured()
    ? "Add ANTHROPIC_API_KEY to .env.local to use Claude."
    : !hasCv(profile)
      ? "Add your CV on the My CV page first."
      : null;

  return (
    <article className="pt-4">
      <Link href="/" className="btn btn-quiet -ml-2 text-sm">
        Back to feed
      </Link>

      <header className="mt-6 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="text-lg font-semibold text-ink-soft">{job.company}</p>
          <h1 className="display mt-1 max-w-[22ch] text-[clamp(2.25rem,5.5vw,3.75rem)] font-extrabold">
            <RevealWords text={job.title} />
          </h1>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-ink-soft">
            <span>{job.location}</span>
            {job.jobType && <span className="capitalize">{job.jobType}</span>}
            {job.salary && <span className="font-semibold text-moss">{job.salary}</span>}
            <span>
              Posted <time dateTime={job.postedAt}>{relativeTime(job.postedAt)}</time>
            </span>
          </div>
        </div>
        <FadeIn delay={0.3} className="flex flex-wrap items-center gap-3">
          <StatusSelect jobId={job.id} status={job.status} />
          <a className="btn btn-blaze" href={job.url} target="_blank" rel="noreferrer">
            Apply on {SOURCE_LABEL[job.source]}
          </a>
        </FadeIn>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="fit-heading" className="border-t-[1.5px] border-ink pt-6">
            <div className="flex flex-wrap items-start gap-5">
              <ScoreBlaze match={job.match} size={88} />
              <div className="min-w-0 flex-1">
                <h2 id="fit-heading" className="display text-[1.9rem] font-bold">
                  {job.match ? VERDICT_COPY[job.match.verdict] : "How well do you fit?"}
                </h2>
                <p className="mt-2 max-w-[60ch] text-ink-soft">
                  {job.match
                    ? job.match.summary
                    : "Claude reads the posting against your CV and tells you, honestly, where you match and what's missing."}
                </p>
              </div>
              <ScoreButton jobId={job.id} rescore={Boolean(job.match)} disabledReason={aiBlocker} />
            </div>

            {job.match && <MatchBreakdown match={job.match} />}
          </section>

          <FadeIn onScroll>
            <DocumentStudio
              key={`${docs.cv?.createdAt}-${docs.cover_letter?.createdAt}`}
              jobId={job.id}
              company={job.company}
              initial={{ cv: docs.cv?.content, cover_letter: docs.cover_letter?.content }}
              disabledReason={aiBlocker}
            />
          </FadeIn>

          <section aria-labelledby="posting-heading">
            <h2 id="posting-heading" className="display mb-4 text-[1.6rem] font-bold">
              The posting
            </h2>
            <PostingText text={job.description} />
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <NotesField jobId={job.id} initial={job.notes} />
          {job.tags.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold">Tags</h2>
              <div className="flex flex-wrap gap-1.5">
                {job.tags.map((t) => (
                  <span key={t} className="tag">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}

function MatchBreakdown({ match }: { match: MatchAnalysis }) {
  return (
    <div className="mt-7 grid gap-6 sm:grid-cols-2">
      <div>
        <h3 className="mb-2 font-bold">Where you match</h3>
        <StaggerList className="space-y-2" itemClassName="border-l-[3px] border-moss pl-3 text-[0.9375rem]" items={match.strengths} />
      </div>
      <div>
        <h3 className="mb-2 font-bold">What&apos;s missing</h3>
        {match.gaps.length ? (
          <StaggerList className="space-y-2" itemClassName="border-l-[3px] border-blaze pl-3 text-[0.9375rem]" items={match.gaps} />
        ) : (
          <p className="text-ink-soft">Nothing significant.</p>
        )}
      </div>
      {match.keywordsToAdd.length > 0 && (
        <div className="sm:col-span-2">
          <h3 className="mb-2 font-bold">Say these words in your CV</h3>
          <p className="mb-2 text-sm text-ink-soft">You have these skills, but your CV doesn&apos;t name them the way this posting does.</p>
          <div className="flex flex-wrap gap-1.5">
            {match.keywordsToAdd.map((k) => (
              <span key={k} className="tag border-ink text-ink">
                {k}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PostingText({ text }: { text: string }) {
  if (!text) return <p className="text-ink-soft">This board didn&apos;t include a description. Open the original posting.</p>;
  return (
    <div className="max-w-[70ch] space-y-3 text-[0.975rem] leading-relaxed">
      {text.split(/\n{2,}/).map((block, i) => {
        const lines = block.split("\n");
        return lines.every((l) => l.startsWith("• ")) ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {lines.map((l, j) => (
              <li key={j}>{l.slice(2)}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {block}
          </p>
        );
      })}
    </div>
  );
}
