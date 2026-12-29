# Operations

## Deployment (only after approval)

### 1. GitHub

The repository is https://github.com/AhmadDhariwal/news-agent.

1. Open it, then **Settings > General**. At the bottom, under **Danger Zone**, check that the visibility is **Private**.
2. Push: `git push origin main`

### 2. Render

1. Sign in at https://dashboard.render.com and add a payment method. Cron jobs have no free plan.
2. **New > Blueprint**. Connect GitHub and give access to `news-agent` only.
3. Choose the repository. Render finds `render.yaml` and shows one Cron Job called `news-agent`.
4. Enter the five values from your `.env`: `DATABASE_URL`, `GEMINI_API_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `MAIL_TO`.
5. Check the price on the page. Press **Apply** (or **Deploy Blueprint**) and wait for the build.

### 3. Failure notifications

In Render, open **Integrations > Notifications** (workspace settings) and turn on email for failures. Then open the cron job, **Settings > Notifications**, and check that it uses them.

The names of buttons in Render can change. They were not checked in the dashboard, because render.com cannot be reached from the development network.

### 4. First run

1. Open the cron job and press **Trigger Run**. If an edition started less than 59 minutes ago, it is sent. Otherwise the run only collects news.
2. The log ends with `Success:`. The next edition must arrive on its own.

Do not press **Trigger Run** while a run is active: Render stops the active one.

### 5. One-time Render feed check (all possible new sources)

The feeds marked `"render_check": true` in `config/sources.json` (listed in `docs/sources.md`) are kept `enabled: false` until verified from Render's network.

To run the one-time check on Render without adding a second cron job or touching Neon, Gemini or Gmail:

1. Open the `news-agent` cron job in Render, go to **Settings > Docker Command** and set `--check-feeds` (or add an environment variable `CHECK_FEEDS_ONLY=1`).
2. Press **Trigger Run** and read the log. It is a table: name, language, country, category, feed result, items, article page, terms and suggested mode. The page is opened only for sources with `fetch_article: true`, and only its length is shown.
3. Clear the Docker Command (or remove `CHECK_FEEDS_ONLY`) so scheduled editions resume normally.
4. For any passing feed you want to turn on, check its publisher terms (for AI and summary display), update `docs/sources.md` and `config/sources.json`, run `npm test`, commit, push, and press **Manual Deploy**.

You can also run the same script locally with `npm run check-feeds:render` (expect blocked feeds to fail on networks that block Indian domains).

### 6. Continuous integration

`.github/workflows/test.yml` runs `npm test` on every push to `main` and pull request, with read-only permissions (`contents: read`), `persist-credentials: false`, and no secrets.

## When something is wrong

| Sign | What to do |
| --- | --- |
| `Invalid login: 535` | Create a new App Password for the sending account and update `.env` and Render |
| Alert "The source ... failed" | Run `npm run check-feeds`. If the publisher blocks us, set `enabled` to `false` in `config/sources.json`. Never work around a block |
| Alert "edition ... failed" | Check the inbox. The edition is not sent again. Its stories can appear in the next edition |
| "Original text, not explained by AI" | Gemini was not available. Nothing to do |
| `waiting_for_next_edition` in the log | These stories had no accepted text yet. The reasons are in the table `story_refusals` |
| Alert "daily limit" | Look at `ai_usage`. The limit is `ai_daily_cap` in `config/settings.json` |
| Alert "database uses" | Lower `article_retention_days` |

After a change in `config/`, `src/` or a workflow: `npm run build`, `npm test`, commit, push, then **Manual Deploy** in Render.

## Data

- The database holds the two email addresses in the setting `mail`, because n8n needs them. The backend never shows settings or error texts.
- Gemini's free plan may use the submitted titles and texts to improve Google products.
