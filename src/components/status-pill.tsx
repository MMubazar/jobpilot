import { STATUS_LABEL, type JobStatus } from "@/lib/types";

const TONE: Record<JobStatus, string> = {
  new: "border-line text-ink-soft",
  saved: "border-ink text-ink",
  applied: "border-moss bg-moss text-paper",
  interview: "border-signal bg-signal text-[#2a2105]",
  offer: "border-blaze bg-blaze text-on-blaze",
  rejected: "border-line text-ink-faint line-through decoration-1",
};

export function StatusPill({ status }: { status: JobStatus }) {
  return (
    <span className={`inline-block rounded-full border-[1.5px] px-2.5 py-0.5 text-[0.8125rem] font-semibold ${TONE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
