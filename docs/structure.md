# Repository structure

This guide is for someone opening the project for the first time. Each folder has one clear job.

## 1. Repository root

```text
news-agent/
  config/               Sources, categories, settings and poems (copied to DB every run)
  database/migrations/  Numbered SQL schema files (applied files never change)
  docs/                 Guides, architecture, operations and historical briefs
  prompts/              Gemini prompt text (editor.md)
  scripts/              CLI commands and shared build/runtime helpers
  server/               Read-only API for the website (local Express + Cloudflare Worker)
  src/                  Pure JavaScript logic for the news pipeline
  templates/            HTML email template (newsletter.html)
  tests/                Unit, integration (PGlite) and container pipeline tests
  web/                  Angular 22 website, offline demos and browser E2E tests
  workflows/            n8n workflow templates (source) and dist (generated)
```

## 2. News pipeline logic (`src/`)

Pure ES modules with no Express dependency. `npm run build` bundles these files into n8n Code nodes.

```text
src/
  text/                 Text cleanup, script checks, numbers and sentence trimming
    captions.js
    check-text.js
    death-numbers.js    Removes ages, dates and years before deaths are counted
    dates.js            Days in texts and reports, and the time zones of sources
    normalize.js
  feeds/                Reading feeds, robots.txt, agency detection and article text
    agency.js
    article-reader.js
    article-text.js
    feed.js
    robots.js
  matching/             Comparing titles, stories and headlines across English and Urdu
    cards.js            Which BBC, DW, NPR and NDTV headlines may be cards on the website
    dedupe.js
    match.js
    same-story.js
  places/               Countries, world regions, Pakistan entities and section placement
    countries.js
    operation-place.js  Where a security operation took place
    pakistan.js
    regions.js
    story-place.js
  editions/             Scheduling, ranking, choosing stories, joins and building editions
    build-edition.js
    candidates.js
    edition-plan.js
    edition.js
    joins.js
    prices.js           The last valid day of a price or rule, and the newest price
    rank.js
    schedule.js
    texts.js
  ai/                   AI gate, Gemini request builders, JSON schemas and answer checks
    ai-request.js
    allowed.js
    government-claims.js  Claims that only a government makes, and party statements
    joining.js
    sorting.js
    writing-deaths.js   Numbers of deaths: the newest one, and a higher one from another report
    writing-facts.js
    writing-schema.js
    writing-validation.js
  email/                HTML and plain-text email rendering
    email-render.js
```

## 3. n8n workflows (`workflows/`)

Edit only `workflows/templates/`, then run `npm run build`. Never edit `workflows/dist/` by hand.

```text
workflows/
  templates/
    00-main.json .. 05-ask-gemini.json   Workflow graphs referencing @code/* and @sql/*
    code/                                25 Code node entry files importing from src/
    sql/                                 27 parameterized PostgreSQL queries
  dist/                                  Built workflow JSON imported into n8n
```

## 4. Read-only API (`server/`)

Routes check inputs. Queries talk to PostgreSQL. Neither does the other's job.

```text
server/
  app.js                Wires all Express routes and error handling
  server.js             Local development server (127.0.0.1:3000)
  worker.js             Cloudflare Worker entrypoint with Access auth
  db/                   Read-only connections, schema version check and web-reader.sql
    connection.js  request.js  version.js  web-reader.sql
  http/                 Input validation, filters, errors, Cloudflare Access check and sending answers
    access.js  errors.js  filters.js  input.js
    json.js             Sends the JSON text that PostgreSQL wrote
    gzip.js             Packs answers of the Cloudflare program for browsers that accept gzip
    no-body.cjs         Stand-in for iconv-lite and qs in the Cloudflare bundle (GET only, no bodies)
  queries/              Parameterized read-only SQL queries; each answer is one query that returns JSON text
    cards.js  columns.js  editions.js  headlines.js  home.js  sources.js  stories.js  story.js
  routes/               HTTP endpoints (/health, /api/*, /editions/:id/preview)
    editions.js  headlines.js  health.js  home.js  sources.js  stories.js
```

## 5. Website (`web/`)

Every Angular component lives in its own folder with four files: `.html`, `.scss`, `.spec.ts` and `.ts`. Features never import each other, and `shared/` never calls the server.

```text
web/
  dev/                  Local launcher, offline demo server, API tests and structure test
  design/               Visual reference prototypes
  e2e/                  Playwright browser checks across widths, languages and themes
  src/
    index.html  main.ts
    styles/
      tokens.scss  base.scss  typography.scss  print.scss  _list-page.scss
    app/
      app.component.{html,scss,spec.ts,ts}
      app.config.ts
      app.routes.ts  app.routes.spec.ts

      core/             App-wide data types, services, pure helpers and interceptors (draws nothing)
        models/         story.model.ts  edition.model.ts  headline.model.ts  home.model.ts
        services/       api.service.ts  settings.service.ts  reading.service.ts  saving.service.ts
                        pictures.service.ts  screen.service.ts  menu.service.ts  filters.service.ts
                        edition-watch.service.ts  stay-put.service.ts
        utils/          arrange.util.ts  story-text.util.ts  sentences.util.ts
                        format.util.ts  links.util.ts
        constants/      sections.constants.ts
        interceptors/   demo.interceptor.ts

      layout/           Frame around every page
        header/  section-menu/  settings-menu/  language-choice/  phone-bar/  footer/

      features/         One folder per lazy-loaded page (page-only parts live in components/)
        today/          components/{full-view,quick-view,main-section,wide-section,pair-section}/
        story/          components/{two-languages,reports,video}/
        section/
        headlines/
        search/
        saved/
        archive/
        edition/

      shared/           Reusable UI parts across pages (never loads data)
        components/
          story/        story-lead/  story-card/  story-row/  story-grid/
                        story-title/  story-text/  story-meta/  feature/
          ui/           picture/  icon/  pager/  switch/  save-button/
                        load-error/  section-header/  tools/
          print-stories/
        directives/
          shortcuts/

      testing/
        open-page.ts    Helper for rendering routed pages in unit tests
```

## 6. Tests (`tests/`) and docs (`docs/`)

```text
tests/
  unit/                 Mirrors src/ (ai, editions, email, feeds, matching, text) plus env & workflows
  integration/          PGlite tests for migrations, SQL, config sync and server API
  pipeline/             End-to-end Docker container runs with fake feeds, AI and mail

docs/
  architecture.md       High-level flow and component overview
  structure.md          This folder map
  operations.md         Deployment, Render feed check, CI and rollback
  sources.md            Publisher rules and feed review table
  learn-n8n.md          Workflow walkthrough, node by node
  decisions.md          Record of technical decisions
  progress.md           Current state and past test runs
  briefs/               Original project briefs (PROMPT, NEXT-PHASE, BRIEF, START-HERE, WEB-LIVE, RESTRUCTURE)
```

## Where do I put a new ...?

| What you are adding | Where it goes |
| --- | --- |
| News source, setting, category or poem | `config/` (`sources.json`, `settings.json`, `categories.json`, `poems.json`) |
| Database table, column or SQL function | A new numbered file in `database/migrations/` (never edit applied files); add website columns to `server/db/web-reader.sql` |
| Pipeline rule or text/matching helper | The matching topic folder under `src/` plus a matching test in `tests/unit/<topic>/` |
| n8n Code or SQL step | `workflows/templates/code/` or `workflows/templates/sql/`, wired in `workflows/templates/*.json`, then run `npm run build` |
| Read-only API endpoint | Route in `server/routes/`, query in `server/queries/`, wire in `server/app.js`, test in `tests/integration/web-api.test.js` |
| Website page | New folder under `web/src/app/features/<page>/` (4 files), API method in `core/services/api.service.ts`, route in `web/src/app/app.routes.ts` |
| Page-only subcomponent | `web/src/app/features/<page>/components/<name>/` (4 files) |
| Reusable UI widget or story display part | `web/src/app/shared/components/ui/<name>/` or `shared/components/story/<name>/` (4 files, no `ApiService`) |
| App-wide state or helper function | `web/src/app/core/services/` or `web/src/app/core/utils/` (with a `.spec.ts` beside it) |

## Example: what happens when a reader opens `/world`

1. **Click and route match.** The reader clicks **World** in `web/src/app/layout/header/header.component.html` (or opens `/world` directly). `web/src/app/app.routes.ts` matches `path: 'world'` and lazy-loads `SectionComponent`.
2. **Page requests data.** `web/src/app/features/section/section.component.ts` reads URL filters from `FiltersService` (`web/src/app/core/services/filters.service.ts`) and calls `api.loadStories(...)` on `ApiService` (`web/src/app/core/services/api.service.ts`). That sends `GET /api/stories?category=world&page=1`.
3. **Server entry and security.**
   - Locally: `server/server.js` passes the request to `server/app.js` using `server/db/connection.js`.
   - On Cloudflare: `server/worker.js` checks the Cloudflare Access login in `server/http/access.js`, opens one `BEGIN READ ONLY` transaction via `server/db/request.js`, and calls `server/app.js`.
4. **Input check.** `server/routes/stories.js` receives `GET /api/stories` and validates all query parameters with `readStoryFilters()` in `server/http/filters.js` and `server/http/input.js`.
5. **Database query.** `server/queries/stories.js` runs `listStories()` against PostgreSQL (`story_details`, `story_versions`, `stories` and `categories`) in read-only mode. PostgreSQL writes the whole answer `{ page, page_size, total, new_total, stories, countries }` as JSON text in one query, and `server/http/json.js` sends it unchanged.
6. **Drawing the page.** `SectionComponent` groups the returned stories by world region (`web/src/app/core/constants/sections.constants.ts`) and passes them to shared display components in `web/src/app/shared/components/`: `ToolsComponent`, `FeatureComponent`, `StoryGridComponent` (which uses `StoryCardComponent`, `StoryTitleComponent`, `StoryTextComponent`, `StoryMetaComponent`, `PictureComponent`, `SaveButtonComponent`) and `PagerComponent`.
