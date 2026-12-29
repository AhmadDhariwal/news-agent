# news-agent

A personal news service. n8n collects English and Urdu news from official feeds, joins reports about the same event, writes each story in simple English and Urdu with Gemini in a short and a longer version, and sends five email editions a day. A small Express backend shows the saved news on your own computer.

## First start (Windows, PowerShell)

You need Docker Desktop and Node.js 22 or newer.

```powershell
npm install
npm run setup      # creates local passwords in .env.local
Copy-Item .env.example .env   # only if .env does not exist; then fill it in
npm start          # local database and n8n editor: http://127.0.0.1:5678
npm run doctor     # checks everything
```

The first time, the n8n editor asks you to create an owner account. It stays on your computer.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` / `npm stop` | Starts or stops the local database and the n8n editor. Your changes in the editor are kept |
| `npm run server` | Read-only backend on http://127.0.0.1:3000. Add `-- --neon` to read the cloud database |
| `npm run doctor` | Checks settings, database, workflows, Gemini key and Gmail login. Sends nothing |
| `npm run send-test` | Full run with the local database. Sends one email labelled TEST |
| `npm run run-now` | A real run with the local database. Sends an edition only when one is due |
| `npm run cloud-test` | Full run in the cloud container with a separate Neon branch (`CLOUD_TEST_DATABASE_URL`) and at most 15 Gemini requests. The email is only recorded in `tmp/` |
| `npm run preview` | Saves the newest sent local edition as `tmp/preview.html` |
| `npm run build` | Builds `workflows/dist/` after a change in `workflows/templates/`, `src/`, `prompts/` or `templates/` |
| `npm run export-check` | Shows differences between the editor and the repository |
| `npm run check-feeds` | Tests every news feed |
| `npm run check-feeds:render` | Table of all possible new sources: feed, robots.txt and one article page (made for Render) |
| `npm test` | Unit and integration tests. No Docker, no network |
| `npm run test:pipeline` | The real container with local feeds, AI and mail server. Build the image first with `npm run cloud-test` or `docker build -t news-agent:local .` |

## Backend

| Route | Result |
| --- | --- |
| `GET /health` | State of the backend and database |
| `GET /api/editions?page=1` | Editions, newest first |
| `GET /api/editions/:id` | One edition with stories, headlines and poem |
| `GET /api/stories?category=pakistan&search=budget&page=1` | Stories, newest version of each. All filters are optional |
| `GET /api/sources` | News sources and their state |
| `GET /editions/:id/preview` | The email of an edition |

## More

- [docs/learn-n8n.md](docs/learn-n8n.md): every workflow, node by node
- [docs/architecture.md](docs/architecture.md): how the parts fit together
- [docs/operations.md](docs/operations.md): deployment and problems
- [docs/sources.md](docs/sources.md): news sources and their rules
