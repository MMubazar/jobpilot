"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { extractCvText, saveProfile } from "@/app/actions";
import { Spinner } from "./action-buttons";
import type { Profile } from "@/lib/types";

const CONTACT_FIELDS = [
  { name: "fullName", label: "Full name", autoComplete: "name" },
  { name: "headline", label: "Headline", autoComplete: "organization-title", placeholder: "Frontend Engineer, React and Next.js" },
  { name: "email", label: "Email", autoComplete: "email", type: "email" },
  { name: "phone", label: "Phone", autoComplete: "tel", type: "tel" },
  { name: "location", label: "Location", autoComplete: "address-level2", placeholder: "Lahore, Pakistan" },
  { name: "links", label: "Links", placeholder: "github.com/you, linkedin.com/in/you" },
] as const;

export function ProfileForm({ profile, aiReady }: { profile: Profile; aiReady: boolean }) {
  const [state, formAction, saving] = useActionState(saveProfile, null);
  const [cvText, setCvText] = useState(profile.cvText);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [reading, startReading] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    startReading(async () => {
      setUploadError(null);
      const fd = new FormData();
      fd.set("file", file);
      const res = await extractCvText(fd);
      if (res.ok) setCvText(res.data);
      else setUploadError(res.error);
      if (fileInput.current) fileInput.current.value = "";
    });
  };

  return (
    <form action={formAction} className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label htmlFor="cvText" className="display text-[1.6rem] font-bold">
            CV text
          </label>
          <div className="flex items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,.pdf,.txt,.md,text/plain"
              className="sr-only"
              id="cv-file"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <label htmlFor="cv-file" className={`btn ${reading ? "pointer-events-none opacity-60" : ""}`}>
              {reading && <Spinner />}
              {reading ? "Reading file…" : "Import from PDF"}
            </label>
          </div>
        </div>
        <p className="mt-1 text-sm text-ink-faint">Paste your whole CV, or import a PDF with selectable text. Plain text is fine; formatting doesn&apos;t matter.</p>
        <textarea
          id="cvText"
          name="cvText"
          value={cvText}
          onChange={(e) => setCvText(e.target.value)}
          className="field mt-3 min-h-[28rem] resize-y font-[inherit] text-[0.9375rem] leading-relaxed"
          placeholder={"Experience\nSoftware Engineer, Acme (2023 to now)\n- Built…"}
        />
        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm">
          {uploadError ? (
            <span className="text-danger">{uploadError}</span>
          ) : (
            <span className="text-ink-faint">{cvText.length.toLocaleString()} characters</span>
          )}
        </p>
      </div>

      <div className="space-y-5">
        <fieldset className="space-y-3">
          <legend className="mb-1 font-bold">Contact details</legend>
          {CONTACT_FIELDS.map((f) => (
            <label key={f.name} className="block text-sm font-semibold">
              {f.label}
              <input
                name={f.name}
                type={"type" in f ? f.type : "text"}
                autoComplete={"autoComplete" in f ? f.autoComplete : "off"}
                defaultValue={profile[f.name]}
                placeholder={"placeholder" in f ? f.placeholder : undefined}
                className="field mt-1 font-normal"
              />
            </label>
          ))}
        </fieldset>

        <label className="block text-sm font-semibold">
          Job search keywords
          <input name="keywords" defaultValue={profile.keywords.join(", ")} className="field mt-1 font-normal" />
          <span className="mt-1 block font-normal text-ink-faint">Comma separated, up to 8. Scans look for these in titles and tags.</span>
        </label>

        <div className="border-t border-line pt-5">
          <button type="submit" className="btn btn-blaze w-full justify-center" disabled={saving}>
            {saving && <Spinner />}
            {saving ? "Saving…" : "Save profile"}
          </button>
          <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm">
            {state?.ok === false && <span className="text-danger">{state.error}</span>}
            {state?.ok && <span className="text-moss">Saved. New scans and scores use this version.</span>}
          </p>
          {!aiReady && (
            <p className="text-sm text-ink-faint">
              Claude isn&apos;t connected yet. Add <code className="font-semibold">ANTHROPIC_API_KEY</code> to <code className="font-semibold">.env.local</code> and restart the dev server.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
