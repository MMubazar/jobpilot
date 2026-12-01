<div align="center">

<img src="docs/screenshots/feed-light.png" alt="JobPilot feed: a headline with today's new job count beside a topographic summit map of scored jobs" width="100%" />

# ✈️ JobPilot

### Your AI job hunter that runs on your own machine.

JobPilot scans four job boards, scores every posting against **your** CV with Claude, and writes a tailored CV and cover letter for the jobs worth your time.

[![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Claude](https://img.shields.io/badge/AI-Claude%20API-d97757?logo=anthropic&logoColor=white)](https://platform.claude.com)
[![SQLite](https://img.shields.io/badge/DB-SQLite-003b57?logo=sqlite&logoColor=white)](https://sqlite.org)
[![Motion](https://img.shields.io/badge/Motion-animations-fff200?logo=framer&logoColor=black)](https://motion.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-2ea44f)](LICENSE)

[✨ Features](#-features) · [🚀 Quick start](#-quick-start) · [🧠 How it works](#-how-it-works) · [🏗️ Architecture](#️-architecture) · [🗺️ Roadmap](#️-roadmap)

</div>

---

## 🤔 Why JobPilot?

Job hunting today means opening ten tabs, skimming fifty postings, and rewriting the same CV over and over. **JobPilot** is the autopilot for the boring parts, while you stay the captain and decide where to apply:

| 😩 Before | 😌 With JobPilot |
| --- | --- |
| Checking four job boards every morning | **One click** pulls new postings from all of them, without duplicates |
| Guessing whether you're a fit | Claude gives a **0 to 100 match score**, what you match, and what's missing |
| One generic CV for every job | A **tailored CV and cover letter** for each role, without invented experience |
| Applications tracked in a spreadsheet | A **tracker** that runs from Shortlisted to Offer |

> 🔒 **Private by design.** Your CV lives in a SQLite file on your own computer. It is only sent to the Claude API when *you* click "Score" or "Write".

---

## ✨ Features

- 🛰️ **Multi-board scanner**: pulls from the official public APIs of **Remotive**, **Remote OK**, **Arbeitnow** and **Himalayas** at the same time. If one board is down, the scan still finishes.
- 🧬 **Smart de-duplication**: the same role posted on two boards shows up once, matched by company and title.
- 🎯 **AI match scoring**: Claude reads the posting against your CV and returns a score, a verdict, your strengths, your gaps, and *keywords you should add to your CV*.
- 🏔️ **The summit map**: a topographic chart of your search. Contour lines are score levels, and every scored job is a pin. The closer a pin is to the peak, the better the fit.
- ✍️ **Tailored CV and cover letter**: ATS-friendly Markdown, printable straight to a clean A4 PDF. The prompts forbid inventing employers, dates or skills.
- 🗂️ **Drag-and-drop tracker**: grab a card by its grip and drop it on Shortlisted, Applied, Interviewing, Offer or Passed. It moves at once while the change saves in the background, and every job has notes.
- 📄 **PDF CV import**: drop in your existing CV PDF and JobPilot extracts the text.
- 🎬 **Motion that means something**: the map surveys itself ring by ring, pins drop onto the terrain, and a radar beam sweeps the summit while boards are scanned. [More below](#-motion-design).
- 🌗 **Light and dark themes** that follow your system setting, a **responsive** layout, keyboard-friendly controls, and support for reduced motion.
- ⏰ **Headless mode**: `npm run scrape` runs the same scan from cron, so new jobs are waiting each morning.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/job-detail.png" alt="Job page with a 92 match score, strengths, gaps and a tailored CV" /></td>
    <td width="50%"><img src="docs/screenshots/feed-dark.png" alt="Feed in dark mode" /><br/><img src="docs/screenshots/tracker.png" alt="Application tracker with four stages" /></td>
  </tr>
  <tr>
    <td align="center">🎯 Match analysis and application kit</td>
    <td align="center">🌙 Dark mode and 🗂️ the tracker</td>
  </tr>
</table>

<sub>Screenshots use sample data.</sub>

---

## 🚀 Quick start

### 1️⃣ Prerequisites

- **Node.js 20.9+** (22 LTS recommended)
- A **Claude API key** from the [Claude Console](https://platform.claude.com). You only need it for scoring and writing; scanning and tracking work without it.

### 2️⃣ Install

```bash
git clone https://github.com/MMubazar/jobpilot.git
cd jobpilot
npm install
```

### 3️⃣ Add your API key

```bash
cp .env.example .env.local
```

Open `.env.local` and paste your key:

```env
ANTHROPIC_API_KEY=sk-ant-...
```

### 4️⃣ Run it

```bash
npm run dev
```

Open **http://localhost:3000** 🎉

### 5️⃣ First hunt

1. Go to **My CV**. Paste your CV or import a PDF, then set your keywords (for example `react, next.js, typescript`).
2. Back on **Feed**, click **Scan job boards**.
3. Click **Score 10 newest** and watch the summit map fill up.
4. Open a strong match, then click **Write tailored CV** and **Open printable PDF**.

> 💡 The SQLite database is created automatically at `./data/jobpilot.db`. There's nothing to set up.

---

## ⚙️ Configuration

| Variable | Required | Default | What it does |
| --- | :---: | --- | --- |
| `ANTHROPIC_API_KEY` | ✅ for AI | none | Your Claude API key |
| `CLAUDE_MODEL` | ➖ | `claude-opus-5-5` | Model for every AI call. `claude-sonnet-5-5` or `claude-haiku-5-5` cost less |
| `DATABASE_PATH` | ➖ | `./data/jobpilot.db` | Where the SQLite file lives |

---

## 🧠 How it works

```mermaid
flowchart LR
    subgraph Boards["🌐 Public job APIs"]
        R[Remotive]
        O[Remote OK]
        A[Arbeitnow]
        H[Himalayas]
    end

    Boards -->|Promise.allSettled| N[🧹 Normalise<br/>HTML → text, UTC dates]
    N --> D{🧬 De-dupe<br/>source+id, company+title}
    D --> DB[(🗄️ SQLite)]

    CV[📄 Your CV] --> DB
    DB --> M[🎯 Match scoring<br/>Claude + Zod schema]
    DB --> T[✍️ CV and cover letter<br/>Claude, streamed]
    M --> UI[🏔️ Summit map and feed]
    T --> PDF[🖨️ Printable A4 PDF]
```

### 🔍 How jobs are found

Finding jobs uses **no AI and no API key**. It's plain keyword matching against official public APIs, so scanning is free.

1. 🏷️ **Your keywords drive the search.** You set them on the **My CV** page, for example `react, node, typescript`.
2. 🛰️ **All four boards are asked at the same time:**

   | Board | How JobPilot asks it |
   |---|---|
   | **Remotive** | One search request per keyword. The board does the filtering. |
   | **Remote OK** | Fetches the latest feed, then JobPilot filters it. |
   | **Arbeitnow** | Fetches the first two pages, then JobPilot filters them. |
   | **Himalayas** | Fetches the latest 100 jobs, then JobPilot filters them. |

3. 🎯 **The filter rule:** a job is kept when its **title or tags** contain **any** of your keywords, ignoring case. With `react`, "Senior React Developer" is kept and "Accountant" is not.
4. 🧹 **Clean-up:** postings older than **45 days** are dropped. Duplicates are removed twice: once by board and job ID, and again by company and title, so a role cross-posted on two boards shows up once.
5. 🗄️ **Save:** the remaining jobs go into SQLite. The next scan adds only jobs you haven't seen.

Only after that does Claude step in, and only when you ask it to score a job or write a document.

> 💡 **Few results?** Use broader keywords (`react` instead of `react-native`) or add more of them. All four boards list remote roles only.

### 🎯 The AI layer, in detail

- **Structured outputs**: match analysis is validated against a **Zod schema** through the Anthropic SDK's `betaZodOutputFormat`, so the UI never parses free text.
- **Prompt caching**: your CV sits in a cached system block. Scoring 20 jobs re-reads it from cache at a fraction of the input price.
- **Prompt-injection guard**: job postings are scraped from the open web, so they're fenced inside `<job_posting>` tags and the model is told to treat them as data only.
- **Honesty rules**: the tailoring prompts forbid inventing employers, dates, metrics or skills. Claude may reorder and rephrase, but not fabricate.
- **Resilience**: automatic retries, server-side refusal fallbacks, streaming for long documents, and typed SDK errors mapped to messages you can act on ("Your account is out of credits", not "Error 400").

---

## 🏗️ Architecture

```text
src/
├── app/
│   ├── actions.ts              # Server Actions: scan, score, write, track (Zod-validated)
│   ├── page.tsx                # Feed: hero, summit map, filters, paginated list
│   ├── jobs/[id]/page.tsx      # Job detail: match analysis and application kit
│   ├── jobs/[id]/print/[kind]/ # Clean A4 print view, saved as PDF by the browser
│   ├── tracker/page.tsx        # Pipeline board
│   ├── profile/page.tsx        # CV and keywords
│   └── template.tsx            # Page enter transition
├── components/                 # UI: summit map, score blaze, tracker board, controls
│   └── motion/                 # Providers (Motion + Lenis), reveals, count-up, animated list
└── lib/
    ├── sources/                # One adapter per job board, behind a JobSource interface
    ├── ai/                     # Claude client, match scoring, document tailoring
    ├── repo/                   # Typed data access (jobs, profile)
    ├── db.ts                   # SQLite with WAL and versioned migrations
    └── scrape.ts               # Scan pipeline
scripts/scrape.ts               # Headless scan for cron
```

### 🎬 Motion design

Every animation is tied to something that happened or changed. None of it is decoration.

| Where | What moves | Library |
| --- | --- | --- |
| 🏔️ Summit map | Contour rings draw from the outside in, then pins drop with a spring. Moving the pointer tilts the map in 3D, and higher rings shift further, so the summit has depth. Hovering a pin shows its job. | Motion |
| 📡 Scanning | A radar beam sweeps the map and the rings pulse until the scan finishes. New postings then pop up as a `+N` badge. | Motion |
| 🎯 Match scores | Each gauge sweeps to its score as it scrolls into view, and the number counts up with it. | Motion |
| 📰 Feed | Rows rise in a short stagger on first load. When you search or filter, rows glide to their new place instead of jumping. | CSS + AutoAnimate |
| 🗂️ Tracker | Drag cards between stages. A dropped card glides into its new column with a shared-layout animation. | Motion |
| 🧭 Navigation | One pill slides to the current page, and each page settles in on navigation. | Motion |
| ✍️ Application kit | The tab pill slides, documents crossfade, and placeholder lines "write" themselves while Claude drafts. | Motion |
| 🖱️ Scrolling | Smooth, inertial wheel scrolling. | Lenis |

♿ **Reduced motion is respected everywhere.** Motion skips transform and layout animation, Lenis turns off, scores and counters jump straight to their values, and the summit stops pulsing. A hydration-safe `usePrefersReducedMotion` hook keeps server and client markup identical for these users.

### 🧩 Engineering decisions

| Decision | Why |
| --- | --- |
| **Next.js 16 with Cache Components** | The static shell renders instantly and data streams in through `<Suspense>`. `connection()` keeps synchronous SQLite reads out of prerendering. |
| **Server Actions with an `ActionResult<T>` union** | One typed boundary. Errors come back as values instead of being thrown over the network. |
| **SQLite (`better-sqlite3`)** | No server to run and very fast. WAL mode plus forward-only migrations tracked with `user_version`. |
| **Official public APIs, not HTML scraping** | Stable, legal, and they don't break when a site redesigns. Adding a board means writing one adapter. |
| **No `dangerouslySetInnerHTML`** | Third-party HTML is converted to plain text, and model Markdown is rendered into React elements. There's no XSS surface. |
| **URL-driven filters** | Every filtered view can be shared and bookmarked, and survives a refresh. |
| **Optimistic UI with `useOptimistic`** | Stage changes, by drag or by menu, show instantly. If the server disagrees, the next refresh corrects them. |
| **Three small animation libraries, each for one job** | Motion handles springs, gestures and layout, AutoAnimate handles list diffs, and Lenis handles scrolling. Three.js or Lottie would add a lot of weight for nothing this UI needs. |

---

## 🧰 Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and start |
| `npm run scrape` | Scan all boards from the terminal (good for cron) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |

### ⏰ Scan every morning automatically

```bash
# crontab -e  →  every day at 8:00
0 8 * * * cd /path/to/jobpilot && npm run scrape >> data/scrape.log 2>&1
```

---

## ➕ Add your own job board

Each source implements one small interface in [`src/lib/sources/index.ts`](src/lib/sources/index.ts):

```ts
export interface JobSource {
  id: SourceId;
  fetchJobs(keywords: string[]): Promise<ScrapedJob[]>;
}
```

Map the board's JSON to `ScrapedJob`, add it to `SOURCES`, and it appears in the scan, the filters and the de-duplication. 🔌

> ⚖️ Please respect each site's terms of service and `robots.txt`. Prefer official APIs or RSS feeds, and never scrape pages behind a login.

---

## 🗺️ Roadmap

- [x] Multi-board scanning with de-duplication
- [x] AI match scoring with structured outputs
- [x] Tailored CV and cover letter, with PDF export
- [x] Application tracker with notes
- [ ] 🇵🇰 Pakistani job boards (Rozee.pk, Mustakbil) through RSS where available
- [ ] 📬 Daily email digest of new strong matches
- [ ] 🎤 Interview prep pack generated per job
- [ ] 🧪 Vitest unit tests for sources and parsers
- [ ] 🐳 Docker image for one-command self-hosting

---

## ❓ FAQ

<details>
<summary><b>🔓 Can I use it without a Claude API key?</b></summary>

Yes. Scanning boards, search, filters, the tracker, notes and CV import all work without a key. Only match scoring and the tailored CV and cover letter need one. Until you add a key, those buttons stay disabled.
</details>

<details>
<summary><b>💸 How much does the Claude API cost per job?</b></summary>

Scoring one job is a short request. Writing a CV or cover letter is a longer one. Your CV is prompt-cached, so scoring many jobs in a row is cheaper than scoring them one at a time. For lower bills, set `CLAUDE_MODEL=claude-sonnet-5-5` or `claude-haiku-5-5` in `.env.local`. Check current prices on the [Claude pricing page](https://claude.com/pricing).
</details>

<details>
<summary><b>🤖 Does JobPilot apply to jobs automatically?</b></summary>

No, on purpose. JobPilot finds jobs, scores them and drafts your documents. **You** read them, edit them, and send the application yourself.
</details>

<details>
<summary><b>☁️ Can I deploy it?</b></summary>

Yes, on any host with a persistent disk (Railway, Fly.io, a VPS). Serverless platforms wipe the local SQLite file between requests. To deploy there, swap `db.ts` for a hosted database such as Turso or Postgres.
</details>

<details>
<summary><b>🔑 I added my key but the buttons are still disabled.</b></summary>

Restart `npm run dev` after editing `.env.local`, and make sure you've saved a CV of at least 200 characters on the **My CV** page.
</details>

---

## 🤝 Contributing

Pull requests are welcome! For anything big, please open an issue first so we can agree on the approach.

```bash
npm run lint && npm run typecheck && npm run build
```

## 📜 License

[MIT](LICENSE). Use it, fork it, and make it your own.

<div align="center">
<br/>
Built with ☕ and Claude
<br/>
⭐ <b>If JobPilot helped your job hunt, star the repo!</b> ⭐
</div>
