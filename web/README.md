# The Daily Brief

From the `news-agent-web` worktree root, run `npm --prefix web ci` followed by `npm --prefix web run demo`. The root `start` script belongs to the news pipeline.

## Running locally

Run these commands inside `web/` with Node 24.19 and npm:

```sh
npm ci
npm run demo    # Offline demo with 6 fictional editions (30 stories in the latest)
npm run demo:real  # Offline demo like a real day: 60 invented stories, no sent edition
npm run local   # Local Docker database (server/server.js + Angular dev server)
npm run live    # Live Neon database (server/server.js --neon + Angular dev server; owner only)
```

- All commands check ports `3000` and `4200` before starting and report clearly if either port is busy.
- `npm run local` and `npm run live` start the read-only API on `127.0.0.1:3000`, wait until `/health` responds, launch Angular on `http://localhost:4200`, and stop both processes on Ctrl+C.
- Before listening, `server/server.js` verifies migration `004_next_phase.sql` columns exist. If the database is older, it stops with: `The database is older than this website. Deploy the news system first.`
- Every database query runs inside a `BEGIN READ ONLY` transaction. Server logs print only the kind of database error (never addresses, passwords, or article text); the browser shows a simple message.

## Where everything is

One question decides where code goes: does it fetch, does it decide, or does it draw?

```text
server/                    the read-only API
  app.js                   puts the routes together
  server.js                starts it on this computer
  routes/                  one file per address: checks the input, sends the answer
  queries/                 one file per kind of answer: talks to the database, nothing else
  http/                    input checks, filters, errors
  db/                      the read-only connection and the check of the database version

web/src/app/
  core/                    no HTML in here
    api.ts                 the only file that calls the server
    models.ts              the shape of every answer
    settings.ts            language, dark mode (and every label in two languages)
    reading.ts             saved stories, last visit, Full or Quick, text size
    format.ts, sentences.ts, sections.ts, links.ts     small helpers without state
  layout/                  what stands around every page: header, menus, phone bar
  pages/                   one folder per page: loads the data and places the parts
  shared/                  parts that several pages use: they get inputs and never load data
web/src/styles/            tokens (colours, sizes), base, typography, print
```

How one page is made: the browser opens `/section/world`. `app.routes.ts` picks `pages/section`. That page asks `core/api.ts`, which calls `/api/stories`. On the server `routes/stories.js` checks the input and calls `queries/stories.js`. The answer goes back the same way, and the page gives each story to a part in `shared/`.

Rules that keep it simple:

- No SQL in `routes/`. No `req` or `res` in `queries/`.
- A page never calls the server by itself, and a part in `shared/` never loads anything.
- One job per file. Over 150 lines is a sign to split it.
- To add a page: a function in `core/api.ts`, a folder in `pages/`, one line in `app.routes.ts`.

## Demo data & design notes

- Six fictional editions simulate two publishing days (10 stories each in editions 1–5; 30 stories in edition 6, covering long English and Urdu headlines, missing/broken pictures, non-AI stories, English-only and Urdu-only stories, updates with earlier versions, 8 sources with state/government labels, `Read also`, related stories, older >48h stories, and pre-migration-004 stories without region/country/reading).
- Wide layout pairs English (LTR) and Urdu (RTL) across a thin centre spine; phone layout stacks translations and shows the first 4 stories per section on Today with a "Show N more" button. Tablet, desktop and print show them at once.
- `demo:real` (`dev/real-stories.js`) has 30 Pakistan, 12 World, 7 Business, 6 Technology, 4 Sport and 1 Entertainment story from the last 24 hours. Texts are long and short, some stories have no picture and some have one language. Check every design change with both demos.
- Returning to an open tab after 10 minutes or more checks `/api/editions?page=1` once and displays a small "New edition: ..." button without replacing the page or polling in the background.
- Newsreader, IBM Plex Sans, and Noto Nastaliq Urdu are self-hosted via npm under SIL OFL 1.1.
- Print stylesheets format single stories and 30-story editions (10–12 A4 pages) with English and Urdu side by side, small pictures beside the text, page numbers, source URLs, and the edition date/time as the title.

## How the pages work

- **Bands.** Today shows the lead, then each section as a full-width band. Pakistan and World start with one large story and show at most 10; the others show at most 4. A link leads to the rest.
- **Columns.** 3 from 1280 px, 2 from 760 px, 1 on phones, and never more than there are stories. `core/balance.ts` divides the stories by their measured height. No column may be shorter than the longest one by more than one story. When one column still ends early, `[briefColumns]` lets its large pictures grow a little (`--grow`).
- **Order.** `importance × 0.5^(age in days)`, the same rule as the email (`scoreStory` in `src/rank.js`). Without a sent edition, `/api/home` uses it for the lead and for all sections.
- **New stories.** `?show=new` in the address shows only stories since the last visit. The API gets `since` (the time of the last visit) and `only=new`, and returns `total` and `new_total` for the two numbers. When more than half are new, single stories are not marked.
- **Quick view.** `shared/quick-story`: one row per story, with the summary behind the small arrow.
- **Saved stories.** Only their numbers are kept, in this browser (`localStorage`). A removed story stays on the Saved page until the page is left, so that a mistake can be undone.
- **Short texts.** `excerpt()` in `core/sentences.ts` never ends at an abbreviation such as `J.D.`, `Rs.`, `U.S.` or `Dr.`.

## Pictures and video

The demo API generates its SVG illustrations locally. Story 56 has a deliberately broken picture URL (`/api/pictures/missing`) to verify graceful removal. External images use HTTPS without a referrer. A video player appears only after a click (`youtube-nocookie.com`).

## Verification

- Root tests (including read-only transaction, migration-004 check, email parity, and safe error logging): `npm test` from the repository root.
- Web unit tests, demo API + port-check tests, and production bundle + 170 kB first-page gzip budget:
  - `npm test`
  - `node --test dev/api.test.js`
  - `npm run build`
- Full Playwright browser suite. It serves the built `dist/browser` with both demos on free ports, so run `npm run build` first:
  - `node e2e/run.js` runs all scripts, three at a time. `node e2e/run.js flow.js real.js` runs only these.
  - `bands.js` checks the column rules on both demos. `real.js` follows a reader through the real demo.
  - `shots.js` takes full-page pictures of Today in both demos, both views, three languages and four widths. Open `web/shots/full/index.html` to see them all.
  - Screenshots and PDFs are written to ignored `web/shots/`. Never save screenshots of real news.

## Needed from main

Save an optional video per story version and return it in list and detail responses. Use `null` when absent. Otherwise store `youtube_id` (exactly 11 ASCII letters, digits, underscores or hyphens), `title` and `channel` as plain text from a verified source. Do not store embed code or player URLs. Never attach media to restricted headlines.
