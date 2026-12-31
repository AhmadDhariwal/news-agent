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

`.github/workflows/test.yml` runs on every push to `main` and pull request, with read-only permissions (`contents: read`), `persist-credentials: false`, and no secrets. It runs two jobs: `news` (`npm ci`, `npm run format:check`, `npm test`) and `website` in `web/` (`npm ci`, `npm run format:check`, `npm test`, `node --test dev/api.test.js dev/structure.test.js`, `npm run build`).

## Where to deploy each change

| What changed | Render (news pipeline) | Cloudflare (website) | Notes |
| --- | --- | --- | --- |
| `src/`, `workflows/templates/` (after `npm run build`), `prompts/`, `templates/`, `config/`, `scripts/`, `Dockerfile`, `render.yaml` | **Yes** (push to `main`, then **Manual Deploy**) | No | Runs the hourly news pipeline and emails |
| `database/migrations/` (new numbered migration) | **Yes, first** (push, **Manual Deploy**, wait for first run) | Only if `server/` or `web/` also changed | If the website needs the new tables or columns, run updated `server/db/web-reader.sql` in Neon after the migration |
| `web/` (Angular app, `web/wrangler.jsonc`) | No | **Yes** (`npm run build` and `npx wrangler deploy` in `web/`) | Website files and Cloudflare Worker settings |
| `server/` (read-only API, `server/worker.js`) | No | **Yes** (`npm run build` and `npx wrangler deploy` in `web/`) | Express is not in the Render image; Cloudflare runs `server/worker.js` |
| `server/db/web-reader.sql` | No | Run in **Neon SQL Editor** (plus Cloudflare if `server/` or `web/` changed) | Grants the read-only `web_reader` role access to new tables or columns |
| `docs/`, `tests/`, `.github/workflows/`, `README.md`, `AGENTS.md` | No | No | Documentation and automated checks only |

## Deploying a new version between two editions

Migrations and the configuration are applied by the **first run** of the new version, not by the deployment itself. The best time is **11:10 in Karachi**, after the 11:00 edition: the runs at 12:00, 13:00 and 14:00 only collect, so there are almost four hours to look before the 15:00 edition.

1. The morning before: `npm test`, `npm run test:pipeline` and `npm run cloud-test` must pass. `cloud-test` uses the separate Neon branch in `CLOUD_TEST_DATABASE_URL`. Do not add that name in Render.
2. Check that the 11:00 edition has arrived and that its run in Render has ended.
3. In Neon, create a branch from the live branch and call it `before-deploy`. It is the safety copy. The free plan can only go back 6 hours without it.
4. Push. In Render, open the cron job and press **Manual Deploy**. Check that it shows the right commit. Wait until the build has succeeded, before 11:55. If the build fails, the old version stays.
5. Do not press **Trigger Run**: it stops an active run. Wait for 12:00.
6. After the 12:00 run, the log must show `New migrations: 1` and `Success:`. The runs at 13:00 and 14:00 must show `New migrations: 0` and `Success:`.
7. If one of them fails, go back before 14:50. Then look at the 15:00 email.

A deployment does not touch an active run, and Render never runs two at once.

### Order for this deployment (migration 006 and website cards)

The website reads the new `sources.web_card` column and `headline_checks` table from migration `006_web_cards.sql`, so deploy strictly in this order:

1. **Render first:** after approval, push to `main`, press **Manual Deploy** on the `news-agent` cron job in Render, and wait for the Docker build to finish.
2. **Wait for a successful run with migration 006:** let the next hourly run complete (do not press **Trigger Run** while a run is active) and verify the log shows `New migrations: 1` (`006_web_cards.sql`), card checks in `cards`, and `Success:`.
3. **Run `server/db/web-reader.sql` in Neon:** open the Neon SQL Editor and run `server/db/web-reader.sql` so the read-only `web_reader` role can read `headline_checks` and `sources.web_card`. Confirm the returned list has all 10 allowed tables/views (including `headline_checks`) and none of `settings`, `run_log` or `alerts`.
4. **Deploy the website last:** in `web/`, run `npm run build` and `npx wrangler deploy`. Deploying the website before steps 1–3 will fail the startup schema check or lack permission on `headline_checks`.

### Going back

Render's rollback does not support cron jobs (API documentation), so go back with Git. The owner chooses the commit that was live before the deployment (for example, `5f78b18` was the last live version before the restructure work). This keeps the history and also restores the old schedule in `render.yaml`:

```bash
git restore --source=<last-live-commit> --staged --worktree .
git commit -m "Go back to the previous live version"
git push origin main
```

Then press **Manual Deploy**, not in the last ten minutes before an edition. To return to the new version, run `git revert HEAD`, push and deploy again.

- **Leave the database as it is.** The old version was tested on a database with migration 004, the new configuration and stories of the new version. Its first run writes its own settings back.
- **Do not restore the database only because of the code.** It would forget which editions were sent, and an edition of the last three hours could be sent twice. Use `before-deploy` only when data is damaged. Suspend the cron job first, and wait three hours after the last edition.
- The old version allows 40 Gemini requests a day. If the new version has already used more, the old one sends original text and one alert until 13:00 in Karachi.
- The old version does not know joined stories. For one day after going back, one event can appear twice.

## When something is wrong

| Sign | What to do |
| --- | --- |
| `Invalid login: 535` | Create a new App Password for the sending account and update `.env` and Render |
| Alert "The source ... failed" | Run `npm run check-feeds`. If the publisher blocks us, set `enabled` to `false` in `config/sources.json`. Never work around a block |
| Alert "edition ... failed" | Check the inbox. The edition is not sent again. Its stories can appear in the next edition |
| "Original text, not explained by AI" | Gemini was not available. Nothing to do |
| `waiting_for_next_edition` in the log | These stories had no accepted text yet. The reasons are in the table `story_refusals` |
| Alert "daily limit" | Look at `ai_usage`. The limits are `ai_daily_cap` and, for one edition, `ai_edition_cap` in `config/settings.json`. The day of Gemini starts at 13:00 in Karachi |
| Alert "database uses" | Lower `article_retention_days` |

After a change in `config/`, `src/` or a workflow: `npm run build`, `npm test`, commit, push, then **Manual Deploy** in Render.

## Data

- The database holds the two email addresses in the setting `mail`, because n8n needs them. The backend never shows settings or error texts.
- Gemini's free plan may use the submitted titles and texts to improve Google products.
