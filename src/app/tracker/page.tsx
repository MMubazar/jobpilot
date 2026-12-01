import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RevealWords } from "@/components/motion/reveal-words";
import { TrackerBoard } from "@/components/tracker-board";
import { listPipelineJobs } from "@/lib/repo/jobs";

export const metadata: Metadata = { title: "Tracker" };

export default function TrackerPage() {
  return (
    <>
      <header className="pt-6 md:pt-10">
        <h1 className="display text-[clamp(2.5rem,6vw,4rem)] font-extrabold">
          <RevealWords text="Your trail" />
        </h1>
        <p className="mt-3 max-w-[52ch] text-lg text-ink-soft">
          Every job you&apos;ve shortlisted, from first look to offer. Drag a card by its grip to move it along, or change its stage from the menu.
        </p>
      </header>
      <Suspense fallback={<div className="mt-10 h-64 animate-pulse rounded-2xl bg-paper-sunk" />}>
        <Board />
      </Suspense>
    </>
  );
}

async function Board() {
  await connection();
  const jobs = listPipelineJobs();

  if (jobs.length === 0) {
    return (
      <div className="mt-10 border-t border-line pt-8">
        <p className="max-w-[48ch] text-lg">
          Nothing tracked yet. Open a job from the <Link href="/" className="font-semibold underline underline-offset-4">feed</Link> and set its
          stage to Shortlisted to start your trail.
        </p>
      </div>
    );
  }

  return <TrackerBoard jobs={jobs} />;
}
