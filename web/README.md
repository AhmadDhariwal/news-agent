# The Daily Brief

From the repository root, run `npm --prefix web ci` followed by `npm --prefix web run demo`. The root `start` script belongs to the news pipeline.

## Running locally

Run these commands inside `web/` with Node 24.19 and npm:

```sh
npm ci
npm run demo       # Offline demo with 6 fictional editions (30 stories in the latest)
npm run demo:real  # Offline demo like a real day: 60 invented stories, no sent edition
npm run local      # Local Docker database (server/server.js + Angular dev server)
npm run live       # Live Neon database (server/server.js --neon + Angular dev server; owner only)
```

- All commands check ports `3000` and `4200` before starting and report clearly if either port is busy.
- `npm run local` and `npm run live` start the read-only API on `127.0.0.1:3000`, wait until `/health` responds, launch Angular on `http://localhost:4200`, and stop both processes on Ctrl+C.
- Before listening, `server/server.js` verifies migration `004_next_phase.sql` columns exist. If the database is older, it stops with: `The database is older than this website. Deploy the news system first.`
- Every database query runs inside a `BEGIN READ ONLY` transaction. Server logs print only the kind of database error (never addresses, passwords, or article text); the browser shows a simple message.

## Where everything is

See [../docs/structure.md](../docs/structure.md) for the map of the whole repository. One question decides where website code goes: does it fetch, does it decide, or does it draw?

```text
server/                    the read-only API
  app.js                   puts the routes together
  server.js                starts it on this computer
  worker.js                starts it at Cloudflare, only for readers who logged in
  routes/                  one file per address: checks the input, sends the answer
  queries/                 one file per kind of answer: talks to the database, nothing else
  http/                    input checks, filters, errors, and the check of the login (access.js)
  db/                      the read-only connections, the check of the database version,
                           and the database user of the website (web-reader.sql)

web/src/app/
  app.component.*          the frame around every page
  app.config.ts            providers, router, and demoInterceptor
  app.routes.ts            the list of all lazy-loaded pages
  core/                    used by the whole site, draws nothing
    models/                story.model.ts, edition.model.ts, headline.model.ts, home.model.ts
    services/              api.service.ts (only file that calls the server), settings, reading,
                           saving, pictures, screen, menu, filters, edition-watch, stay-put
    utils/                 arrange.util.ts, story-text.util.ts, sentences.util.ts,
                           format.util.ts, links.util.ts
    constants/             sections.constants.ts
    interceptors/          demo.interceptor.ts
  layout/                  what stands around every page: header, section-menu, settings-menu,
                           language-choice, phone-bar, footer
  features/                one folder per page: today, story, section, headlines, search,
                           saved, archive, edition (page-only parts live in components/)
  shared/                  parts that several pages use; they never load data
    components/
      story/               story-lead, story-card, story-row, story-grid,
                           story-title, story-text, story-meta, feature
      ui/                  picture, icon, pager, switch, save-button, load-error,
                           section-header, tools
      print-stories/       print layout of stories
    directives/
      shortcuts/           keyboard shortcuts directive
  testing/                 open-page.ts helper for component tests
web/src/styles/            tokens, base, typography, print, _list-page
```

How one page is made: the browser opens `/world`. `app.routes.ts` picks `features/section`. That page injects `ApiService` (`@core/services/api.service`), which calls `/api/stories`. On the server `routes/stories.js` checks the input and calls `queries/stories.js`. The answer goes back the same way, and the page gives each story to a part in `shared/`.

Rules that keep it simple:

- No SQL in `routes/`. No `req` or `res` in `queries/`.
- A page talks to the server only through `ApiService`, and `shared/` never loads data.
- Features never import from each other. What two features need goes to `shared/` or `core/`.
- Every component has its own folder with `.html`, `.scss`, `.spec.ts`, and `.ts` (checked by `dev/structure.test.js`).
- To add a page: a method in `core/services/api.service.ts`, a folder in `features/`, one line in `app.routes.ts`.

## Demo data & design notes

- Six fictional editions simulate two publishing days (10 stories each in editions 1–5; 30 stories in edition 6, covering long English and Urdu headlines, missing/broken pictures, non-AI stories, English-only and Urdu-only stories, updates with earlier versions, 8 sources with state/government labels, `Read also`, related stories, older >48h stories, and pre-migration-004 stories without region/country/reading).
- An email with 30 stories appears completely at every width, also on a phone.
- `demo:real` (`dev/real-stories.js`) has 30 Pakistan, 12 World, 7 Business, 6 Technology, 4 Sport and 1 Entertainment story from the last 24 hours. Texts are long and short, some stories have no picture and some have one language. Check every design change with both demos.
- Returning to an open tab after 10 minutes or more checks `/api/editions?page=1` once and displays a small "New edition: ..." button without replacing the page or polling in the background.
- Newsreader, IBM Plex Sans, and Noto Nastaliq Urdu are self-hosted via npm under SIL OFL 1.1.
- Print stylesheets format single stories and 30-story editions (about 8 A4 pages) with English and Urdu side by side, small pictures beside the text, page numbers, source URLs, and the edition date/time as the title.

## How the pages work

- **Design.** The look follows `web/design/` and `docs/briefs/WEB-LIVE.md`. Colours are in `styles/tokens.scss`: an element with `data-section="world"` gives everything inside it the colour of World.
- **Today, Full.** The main story, four important ones, then the sections. Pakistan and World come first. Two small sections with 3 or more stories stand beside each other; every other one gets the full width. Without a sent email the limits are 10 stories in Pakistan and World and 4 in the others.
- **Today, Quick.** At most 6 stories in Pakistan and World and 3 in the others, on a phone 3 in each.
- **Rows.** 3 columns from 1100 px, 2 from 700 px, 1 on phones. `rowSizes()` in `core/utils/arrange.util.ts` never leaves one story alone below a full row. `e2e/amounts.js` checks 0 to 30 stories in a section.
- **Texts.** Large stories show the complete `what_happened`. The others show whole sentences up to about 170 letters, and Quick shows one sentence. "Read here" opens the rest in the same place (`core/services/stay-put.service.ts` keeps the page still).
- **No picture.** In a row with pictures the headline stands on a box in the colour of the section. `core/services/pictures.service.ts` remembers pictures that did not load, so they get the same box.
- **Once per page.** The same story, or two stories with the same `event_id`, are never twice on Today. After an email, at most five important new stories stand under "Since the last email".
- **Order.** `importance × 0.5^(age in days)`, the same rule as the email (`scoreStory` in `src/editions/rank.js`). Without a sent edition, `/api/home` uses it for the lead and for all sections.
- **New stories.** `?show=new` in the address shows only stories since the last visit. The API gets `since` (the time of the last visit) and `only=new`, and returns `total` and `new_total` for the two numbers. When more than half are new, single stories are not marked.
- **Saved stories.** Only their numbers are kept, in this browser (`localStorage`). A removed story stays on the Saved page until the page is left, so that a mistake can be undone.
- **Short texts.** `excerpt()` in `core/utils/sentences.util.ts` never ends at an abbreviation such as `J.D.`, `Rs.`, `U.S.` or `Dr.`.

## Pictures and video

The demo API generates its SVG illustrations locally. Story 56 has a deliberately broken picture URL (`/api/pictures/missing`) to verify graceful removal. External images use HTTPS without a referrer. A video player appears only after a click (`youtube-nocookie.com`).

## Hosting

Prepared but not deployed. `HOSTING.md` has the steps for the owner, and `wrangler.jsonc` the settings. `npm run test:cloud` starts the Cloudflare version on this computer with invented news and checks right, wrong and missing tokens. `npm run measure:cloud` measures the CPU time of every address: loading the program, the first request in a new program and later requests, each split into Express, login, database, JSON, our queries and the runtime itself. `npm run measure:cloud -- real` uses the larger invented database, and addresses such as `npm run measure:cloud -- home stories/51` measure only those. After a new migration, add new columns to `server/db/web-reader.sql` and run it again.

## Verification

- Root tests (including read-only transaction, migration-004 check, email parity, and safe error logging): `npm test` from the repository root.
- Web formatting, unit tests, structure check, demo API + port-check tests, and production bundle + 170 kB first-page gzip budget:
  - `npm run format:check`
  - `npm test`
  - `node --test dev/api.test.js dev/structure.test.js`
  - `npm run build`
- Full Playwright browser suite. It serves the built `dist/browser` with both demos on free ports, so run `npm run build` first:
  - `node e2e/run.js` runs all scripts, two at a time. `node e2e/run.js flow.js real.js` runs only these.
  - `rules.js` holds the rules of the design. `bands.js` checks them on both demos, and `amounts.js` with any number of stories. `real.js` follows a reader through the real demo.
  - `shots.js` takes full-page pictures of Today in both demos, both views, three languages and four widths. Open `web/shots/full/index.html` to see them all.
  - Screenshots and PDFs are written to ignored `web/shots/`. Never save screenshots of real news.

## Needed from main

Save an optional video per story version and return it in list and detail responses. Use `null` when absent. Otherwise store `youtube_id` (exactly 11 ASCII letters, digits, underscores or hyphens), `title` and `channel` as plain text from a verified source. Do not store embed code or player URLs. Never attach media to restricted headlines.
