import "server-only";
import { config } from "../config";
import type { DocumentKind, Job, Profile } from "../types";
import { AiError, FALLBACK_OPTIONS, UNTRUSTED_NOTE, candidateSystemBlocks, getClient, jobPostingBlock } from "./claude";

const SHARED_RULES = `Hard rules:
- Use only facts present in the candidate's CV. Never invent employers, dates, degrees, metrics or skills. Rephrasing and reordering is fine; fabrication is not.
- Mirror the posting's vocabulary where the candidate genuinely has the skill, so applicant-tracking systems pick it up.
- Output Markdown only, with no preamble or closing commentary.

${UNTRUSTED_NOTE}`;

const PROMPTS: Record<DocumentKind, { instructions: string; task: string }> = {
  cv: {
    instructions: `You are a senior technical CV writer. You rewrite a candidate's CV so it targets one specific job.

Format:
- "# Full Name", then one line with contact details separated by " | ".
- "## Summary": three sentences aimed at this role.
- "## Skills": grouped lines such as "**Frontend:** React, Next.js, TypeScript", most relevant group first.
- "## Experience": "### Role — Company" then an italic line with dates and location, then 3–5 bullets. Lead each bullet with a strong verb and keep any numbers the CV already has.
- "## Projects" and "## Education" when the CV has them.
- Fit on two printed pages. Drop or shorten what's irrelevant to this job.

${SHARED_RULES}`,
    task: "Write the tailored CV for the job above.",
  },
  cover_letter: {
    instructions: `You are a senior technical recruiter who writes cover letters that hiring managers actually read.

Format:
- Start with "# Full Name" and one contact line separated by " | ".
- Then a short greeting ("Dear Hiring Team at Company,").
- Three or four short paragraphs, 250–330 words in total: why this company and role, two concrete proofs from the CV mapped to the job's biggest needs, then a confident close.
- Sign off with the candidate's name.

Tone: specific, warm, direct. Avoid clichés like "I am writing to express my interest" or "I believe I would be a great fit".

${SHARED_RULES}`,
    task: "Write the cover letter for the job above.",
  },
};

export async function generateDocument(kind: DocumentKind, job: Job, profile: Profile): Promise<string> {
  const { instructions, task } = PROMPTS[kind];

  // Streaming keeps long generations clear of HTTP timeouts.
  const response = await getClient()
    .beta.messages.stream({
      model: config.claudeModel,
      max_tokens: 16000,
      ...FALLBACK_OPTIONS,
      output_config: { effort: "high" },
      system: candidateSystemBlocks(instructions, profile),
      messages: [{ role: "user", content: `${jobPostingBlock(job)}\n\n${task}` }],
    })
    .finalMessage();

  if (response.stop_reason === "refusal") throw new AiError("Claude declined to write this document.");

  const text = response.content
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("")
    .trim()
    .replace(/^```(?:markdown)?\n([\s\S]*)\n```$/, "$1");

  if (!text) throw new AiError("Claude returned an empty document. Try again.");
  if (response.stop_reason === "max_tokens") throw new AiError("The document was cut off. Try again.");
  return text;
}
