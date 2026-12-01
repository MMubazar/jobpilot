import Link from "next/link";
import { ScoreBlaze } from "./score-blaze";
import { StatusPill } from "./status-pill";
import { relativeTime } from "@/lib/text";
import { SOURCE_LABEL, type Job } from "@/lib/types";

export function JobRow({ job }: { job: Job }) {
  return (
    <li className="job-row group relative grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-line py-5 sm:grid-cols-[auto_1fr_auto]">
      <div className="row-span-2 pt-0.5">
        <ScoreBlaze match={job.match} />
      </div>

      <div className="min-w-0">
        <h3 className="text-[1.125rem] font-bold leading-snug">
          {/* Stretched link: the whole row is the click target, the heading stays the accessible name. */}
          <Link href={`/jobs/${job.id}`} className="after:absolute after:inset-0 after:content-[''] group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
            {job.title}
          </Link>
        </h3>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[0.9375rem] text-ink-soft">
          <span className="font-semibold text-ink">{job.company}</span>
          <span>{job.location}</span>
          {job.salary && <span className="text-moss">{job.salary}</span>}
        </p>
      </div>

      <div className="col-start-2 flex flex-wrap items-center gap-1.5 sm:col-start-2 sm:row-start-2">
        {job.status !== "new" && <StatusPill status={job.status} />}
        {job.tags.slice(0, 4).map((t) => (
          <span key={t} className="tag">
            {t}
          </span>
        ))}
      </div>

      <div className="col-start-2 text-sm text-ink-faint sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:text-right">
        <time dateTime={job.postedAt}>{relativeTime(job.postedAt)}</time>
        <span className="sm:block"> on {SOURCE_LABEL[job.source]}</span>
      </div>
    </li>
  );
}
