/**
 * Headless scrape for cron jobs / CI:  npm run scrape
 * Uses the same pipeline as the "Scan boards" button.
 */
import { runScrape } from "@/lib/scrape";

async function main() {
  const summary = await runScrape();
  console.log(
    `✔ Scanned boards in ${(summary.durationMs / 1000).toFixed(1)}s — ${summary.found} matching postings, ${summary.inserted} new.`,
  );
  for (const e of summary.errors) console.warn(`  ⚠ ${e}`);
  process.exitCode = summary.errors.length && summary.found === 0 ? 1 : 0;
}

void main();
