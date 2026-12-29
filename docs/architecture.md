# Architecture

```text
Render Cron Job, every hour                    Your laptop
┌──────────────────────────────┐               ┌───────────────────────────────┐
│ container from Dockerfile    │               │ Docker Compose: n8n editor,   │
│  scripts/cloud-run.js        │               │   PostgreSQL for development  │
│   └ n8n execute "00 Main"    │               │ npm run server: Express,      │
│      feeds → Gemini → Gmail  │               │   read-only, 127.0.0.1        │
└──────────────┬───────────────┘               └───────────────┬───────────────┘
               └────────────► Neon PostgreSQL ◄────(--neon)────┘
```

## One cloud run

1. `cloud-run.js` checks the environment variables, applies migrations and copies `config/` to the database.
2. It copies the prepared n8n database from the image to a temporary folder and imports the three credentials with a new random key.
3. It runs `00 Main` with a limit of 10 minutes.
4. It reads the result from `run_log`. The exit code is 1 when anything failed, so Render shows the run as failed.

The image is built with an n8n database that already contains the published workflows (`scripts/build-n8n-template.js`). It contains no secrets.

## Where things are

| Folder | Content |
| --- | --- |
| `src/` | Decisions as pure functions. Used by n8n, the backend and the tests |
| `workflows/templates/` | Workflows, with their SQL in `sql/` and their code in `code/` |
| `workflows/dist/` | Built workflows, for n8n |
| `server/` | Express backend: `routes/` reads the request, `queries/` reads the database |
| `scripts/` | Commands. `scripts/lib/` is shared code |
| `config/` | Sources, categories, settings and poems. Copied to the database at every run |

## Text of articles

The database keeps at most 500 characters of a feed item. When a story is written, `src/article-reader.js` reads the feed again for the full text, or opens the article page of a source with `fetch_article: true`. That text stays in memory: it is not in the database, the log or the n8n execution history. `story_versions.text_source` says only how it was obtained: `feed_summary`, `feed_full` or `page`.

## Database

`articles` are raw feed items, deleted after 90 days. A `story` is one event. Each time something important changes, it gets a new row in `story_versions`, with its links in `story_sources`. An `edition` is one email, and `edition_items` says which versions were in it; a version can be in one edition only. `story_refusals` holds the reason for every text that was refused, for as long as the logs. Stories that were joined point to their main story with `merged_into`. The view `story_details` joins what an email or website shows.
