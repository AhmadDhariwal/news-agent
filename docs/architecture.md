# Architecture

```text
Render Cron Job (every hour)                  Cloudflare Worker (login required)
┌──────────────────────────────┐              ┌──────────────────────────────────┐
│ container from Dockerfile    │              │ Angular app (web/) +             │
│  scripts/cloud-run.js        │              │  server/worker.js + server/app   │
│   └ n8n execute "00 Main"    │              │   └ read-only API (/api/*)       │
│      feeds → Gemini → Gmail  │              └────────────────┬─────────────────┘
└──────────────┬───────────────┘                               │
               │                                     Hyperdrive (web_reader)
               └──────────────► Neon PostgreSQL ◄──────────────┘
                                       ▲
                              (--neon) │
                     ┌─────────────────┴──────────────────┐
                     │ Your laptop                        │
                     │  Docker Compose: n8n + local DB    │
                     │  npm run server + web/npm run local│
                     └────────────────────────────────────┘
```

## News pipeline (Render + n8n)

Once every hour, Render runs the container built from `Dockerfile` and starts `scripts/cloud-run.js`. The script checks required variables, applies new SQL migrations from `database/migrations/`, copies `config/` to PostgreSQL, copies the pre-built n8n database (`scripts/build-n8n-template.js`) into a temporary folder, imports fresh credentials with a temporary key, and executes `00 Main` with a 10-minute limit. It exits with code 1 if `run_log` records a failure. The image contains no secrets.

## Pure decision modules (`src/`)

All editorial logic lives as plain ES modules in `src/`, split into `text/`, `feeds/`, `matching/`, `places/`, `editions/`, `ai/` and `email/`. Because n8n Code nodes cannot import files at runtime, `npm run build` (`scripts/lib/workflow-build.js`) copies imported files from `src/` directly into `workflows/dist/`. The same modules are tested directly by `npm test` without Docker or network access.

## Text of articles

PostgreSQL stores at most 500 characters from each feed item. When a story is written, `src/feeds/article-reader.js` re-reads the feed for full text or downloads the article page for sources with `fetch_article: true` when `robots.txt` allows it. Full text stays in memory only: it is never saved to PostgreSQL, printed to logs, or stored in n8n execution history. `story_versions.text_source` records only whether text came from `feed_summary`, `feed_full` or `page`.

## Database (PostgreSQL / Neon)

`articles` holds raw feed items and is pruned after 90 days. A `story` represents one news event; whenever something important changes, a new row is added to `story_versions` with links in `story_sources`. An `edition` is one email, and `edition_items` records which story versions were sent so an edition is never sent twice. `story_refusals` records why Gemini outputs were rejected, `merged_into` links joined stories to their main story, and the `story_details` view joins everything needed by emails and the website.

## Read-only API (`server/`)

`server/` serves the saved news and never writes to the database: every query runs inside `BEGIN READ ONLY`. Routes in `server/routes/` validate inputs using `server/http/` and call SQL queries in `server/queries/`. On a laptop, `server/server.js` runs Express on `127.0.0.1:3000`. Online, `server/worker.js` runs behind Cloudflare Access (`server/http/access.js`) using the read-only `web_reader` PostgreSQL role (`server/db/web-reader.sql`). The news pipeline never imports `server/`, and Express is excluded from the cloud container.

## Website (`web/`)

The Angular 22 standalone application in `web/` reads exclusively from the read-only API through `ApiService`. It runs offline with two demo datasets (`npm run demo` and `npm run demo:real`), locally against Docker or Neon (`npm run local` / `npm run live`), or as static assets served alongside `server/worker.js` on Cloudflare. See [docs/structure.md](structure.md) for the complete folder map.
