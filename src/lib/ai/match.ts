import "server-only";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { config } from "../config";
import type { Job, MatchAnalysis, Profile } from "../types";
import { AiError, FALLBACK_OPTIONS, UNTRUSTED_NOTE, candidateSystemBlocks, getClient, jobPostingBlock } from "./claude";

const MatchSchema = z.object({
  score: z.number().describe("0–100. 90+ only for near-perfect fits; most real matches land 55–80."),
  verdict: z.enum(["strong", "good", "stretch", "weak"]),
  summary: z.string().describe("Two sentences, second person, plain language."),
  strengths: z.array(z.string()).describe("Up to 4 concrete overlaps, each citing evidence from the CV."),
  gaps: z.array(z.string()).describe("Up to 4 missing requirements, most important first."),
  keywords_to_add: z.array(z.string()).describe("Up to 6 terms from the posting the candidate genuinely has but the CV doesn't say."),
});

const INSTRUCTIONS = `You are a blunt, experienced technical recruiter scoring how well a candidate fits a job.

Score against what the posting actually requires: must-have skills, seniority, domain, location or timezone limits, and language requirements. A hard blocker (wrong country restriction, required language the candidate lacks, 8+ years asked vs 2 held) caps the score at 40.

Be honest rather than encouraging. Ground every strength and gap in the CV text; never invent experience.

${UNTRUSTED_NOTE}`;

export async function analyseMatch(job: Job, profile: Profile): Promise<MatchAnalysis> {
  const response = await getClient().beta.messages.parse({
    model: config.claudeModel,
    max_tokens: 4000,
    ...FALLBACK_OPTIONS,
    output_config: { effort: "medium", format: betaZodOutputFormat(MatchSchema) },
    system: candidateSystemBlocks(INSTRUCTIONS, profile),
    messages: [{ role: "user", content: `${jobPostingBlock(job)}\n\nScore this candidate for the job above.` }],
  });

  if (response.stop_reason === "refusal") throw new AiError("Claude declined to analyse this posting.");
  const out = response.parsed_output;
  if (!out) throw new AiError("Claude returned an analysis we couldn't read. Try again.");

  return {
    score: Math.round(Math.min(100, Math.max(0, out.score))),
    verdict: out.verdict,
    summary: out.summary,
    strengths: out.strengths.slice(0, 4),
    gaps: out.gaps.slice(0, 4),
    keywordsToAdd: out.keywords_to_add.slice(0, 6),
  };
}
