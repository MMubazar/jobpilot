import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Markdown } from "@/components/markdown";
import { PrintButton } from "@/components/print-button";
import { getDocuments, getJob } from "@/lib/repo/jobs";

export const metadata: Metadata = { title: "Print" };

/** A clean A4 page: the browser's "Save as PDF" turns it into the final file. */
export default function PrintPage({ params }: PageProps<"/jobs/[id]/print/[kind]">) {
  return (
    <Suspense fallback={null}>
      <PrintDocument params={params} />
    </Suspense>
  );
}

async function PrintDocument({ params }: { params: PageProps<"/jobs/[id]/print/[kind]">["params"] }) {
  await connection();
  const { id, kind } = await params;
  if (kind !== "cv" && kind !== "cover_letter") notFound();
  const job = getJob(Number(id));
  const doc = job ? getDocuments(job.id)[kind] : undefined;
  if (!job || !doc) notFound();

  return (
    <div className="py-6">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border-[1.5px] border-line px-4 py-3">
        <p className="text-sm text-ink-soft">
          Choose <strong className="text-ink">Save as PDF</strong> as the printer. Turn off headers and footers for a clean page.
        </p>
        <PrintButton />
      </div>
      <div className="mx-auto max-w-[190mm] bg-paper-raised p-[14mm] shadow-[0_1px_0_var(--line)] print:bg-white print:p-0 print:shadow-none">
        <Markdown source={doc.content} />
      </div>
    </div>
  );
}
