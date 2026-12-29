# The Daily Brief

From the `news-agent-web` worktree root, run `npm --prefix web ci` followed by `npm --prefix web run demo`. The root `start` script belongs to the news pipeline.

## Running locally

Run these commands inside `web/` with Node 24.19 and npm:

```sh
npm ci
npm run demo    # Offline demo with 6 fictional editions (30 stories in the latest)
npm run local   # Local Docker database (server/server.js + Angular dev server)
npm run live    # Live Neon database (server/server.js --neon + Angular dev server; owner only)
```

- All three commands check ports `3000` and `4200` before starting and report clearly if either port is busy.
- `npm run local` and `npm run live` start the read-only API on `127.0.0.1:3000`, wait until `/health` responds, launch Angular on `http://localhost:4200`, and stop both processes on Ctrl+C.
- Before listening, `server/server.js` verifies migration `004_next_phase.sql` columns exist. If the database is older, it stops with: `The database is older than this website. Deploy the news system first.`
- Every database query runs inside a `BEGIN READ ONLY` transaction. Server logs print only the kind of database error (never addresses, passwords, or article text); the browser shows a simple message.

## Demo data & design notes

- Six fictional editions simulate two publishing days (10 stories each in editions 1–5; 30 stories in edition 6, covering long English and Urdu headlines, missing/broken pictures, non-AI stories, English-only and Urdu-only stories, updates with earlier versions, 8 sources with state/government labels, `Read also`, related stories, older >48h stories, and pre-migration-004 stories without region/country/reading).
- Wide layout pairs English (LTR) and Urdu (RTL) across a thin centre spine; phone layout stacks translations and shows the first 4 stories per section on Today with a "Show all N" button (tablet, desktop and print always show all).
- Returning to an open tab after 10 minutes or more checks `/api/editions?page=1` once and displays a small "New edition: ..." button without replacing the page or polling in the background.
- Newsreader, IBM Plex Sans, and Noto Nastaliq Urdu are self-hosted via npm under SIL OFL 1.1.
- Print stylesheets format single stories and 30-story editions (10–12 A4 pages) with English and Urdu side by side, small pictures beside the text, page numbers, source URLs, and the edition date/time as the title.

## Pictures and video

The demo API generates seven SVG illustrations locally. Story 56 has a deliberately broken picture URL (`/api/pictures/missing`) to verify graceful removal. External images use HTTPS without a referrer. A video player appears only after a click (`youtube-nocookie.com`).

## Verification

- Root tests (including read-only transaction, migration-004 check, email parity, and safe error logging): `npm test` from the repository root.
- Web unit tests, demo API + port-check tests, and production bundle + 170 kB first-page gzip budget:
  - `npm test`
  - `node --test dev/api.test.js`
  - `npm run build`
- Full Playwright browser suite (runs cleanly against the built `dist/browser` + demo API on an ephemeral port):
  - `node e2e/run.js` (runs `pdf.js`, `flow.js`, `alignment.js`, `media.js`, `design.js`, `sections.js`, `pages.js`, `layout.js`)
  - Screenshots and PDFs are written to ignored `web/shots/`. Never save screenshots of real news.

## Needed from main

Save an optional video per story version and return it in list and detail responses. Use `null` when absent. Otherwise store `youtube_id` (exactly 11 ASCII letters, digits, underscores or hyphens), `title` and `channel` as plain text from a verified source. Do not store embed code or player URLs. Never attach media to restricted headlines.
