"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { SOURCE_IDS, SOURCE_LABEL } from "@/lib/types";

/** Filters live in the URL so every view is shareable and survives reloads. */
export function FeedFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  // Debounce free-text search so typing doesn't fire a request per keystroke.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const t = setTimeout(() => update({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const sort = params.get("sort") ?? "newest";
  const strong = params.get("strong") === "1";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center" aria-busy={pending}>
      <label className="relative flex-1">
        <span className="sr-only">Search jobs</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search title, company, skill or country"
          className="field"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <label>
          <span className="sr-only">Job board</span>
          <select className="field w-auto" value={params.get("source") ?? ""} onChange={(e) => update({ source: e.target.value || null })}>
            <option value="">All boards</option>
            {SOURCE_IDS.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <div role="group" aria-label="Sort" className="flex rounded-full border-[1.5px] border-line p-0.5">
          {(["newest", "match"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sort === s}
              onClick={() => update({ sort: s === "newest" ? null : s })}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${sort === s ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`}
            >
              {s === "newest" ? "Newest" : "Best match"}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={strong}
          onClick={() => update({ strong: strong ? null : "1" })}
          className={`rounded-full border-[1.5px] px-3.5 py-1.5 text-sm font-semibold ${
            strong ? "border-blaze bg-blaze text-on-blaze" : "border-line text-ink-soft hover:text-ink"
          }`}
        >
          Strong fits only
        </button>
      </div>
    </div>
  );
}
