# Progress

Read this first when you continue the work. State on 1 January 2027.

## Better coverage (31 December 2026 – 1 January 2027, branch `better-coverage`, not merged or deployed)

All 11 points of the owner are implemented and verified (entries 81 to 95 in `docs/decisions.md`):

| # | Point | State | Proof |
| --- | --- | --- | --- |
| 1 | Turn on 18 Render-checked sources | Done | 14 `full` (Geo World, 4 Jang, 6 Aaj, 3 Express Urdu) and 4 `headline_only` (The Nation, ProPakistani, DW Urdu with `show_summary`, AllAfrica); 41 enabled sources total (`tests/unit/feeds/feed-check.test.js`) |
| 2 | Check Indian newspaper terms | Done | The Hindu, The Indian Express and Hindustan Times terms checked and recorded in `docs/sources.md`; all three stay off |
| 3 | Sport & Entertainment 16-hour age limit when unsent | Done | `unsent_max_age_hours: { sport: 16, entertainment: 16 }` in `config/settings.json`; sent stories keep the normal limit (`tests/unit/editions/better-coverage.test.js`) |
| 4 | Major loss / disaster leads before trade or policy | Done | `isMajorLoss` and `isTradeOrPolicy` in `src/editions/rank.js`; years, dates, ages, metaphors and relief offices for past disasters excluded (`tests/unit/editions/better-coverage.test.js`) |
| 5 | Honest headlines, checked "Why it matters" & "Reports differ" | Done | `overstatedHeadline` matches same action and only falls back on clearly wrong headlines in the last try; `unexplainedInWhy` allows story, source, Pakistan section/place and place country; `isOtherReport` drops unrelated or non-conflicting notes (`tests/unit/editions/better-coverage.test.js`) |
| 6 | BBC, DW, NPR and NDTV cards on Today & World | Done | Migration `006_web_cards.sql`, `src/matching/cards.js`, `00-main.json` after publishing (errors never stop or delay email), `server/queries/cards.js`, `outside-card`/`outside-cards` UI; checked across 390, 768, 1366 and 1920 px, English/Urdu/Both, light/dark, 0 WCAG violations |
| 7 | `ws` vulnerability fix & Worker tests in CI | Done | `ws` overridden to `8.23.4` in `web/package.json` (`npm audit` shows 0 vulnerabilities, 0 high); `npm run test:cloud` added to `.github/workflows/test.yml` |
| 8 | Website speed (Cloudflare Worker CPU) | Done | One-query JSON in PostgreSQL, `iconv-lite`/`qs` excluded, gzip responses, `npm run measure:cloud` split by part (table below) |
| 9 | Same names, places, dates, numbers & claims in English and Urdu | Done | `unequalFact` and `unequalDates` support `بروز <day>` for all 7 days; two different dates stay refused in the last try while a single-language date becomes a note (`tests/unit/editions/better-coverage.test.js`) |
| 10 | Publisher groups in edition report | Done | `countPublisherGroups` in `src/editions/edition-plan.js` and `publisher_groups` in `build-email.js` / `run_log` |
| 11 | Full verification, deployment order & real TEST email | Done | 205 unit/integration tests (including migration 006 on existing data), 5 Docker pipeline tests (including card-error isolation), 144 Angular + 7 web API/structure + 2 Worker + 15/15 browser E2E scripts, deployment order in `docs/operations.md`, and real TEST email (below) |

### 8. Website speed

The live Worker showed a median of 40.9 ms CPU time; the free plan allows 10 ms. `npm run measure:cloud` now splits the time by part (entries 81 to 86 in `docs/decisions.md`). Measured on this laptop with the invented database, middle of three runs, before (`1932be9`), after speed work (`f4aa054`), and after adding cards and `ws@8.23.4`:

| | Before | After speed work | With cards + `ws@8.23.4` |
| --- | --- | --- | --- |
| Bundle | 1,516 kB | 847 kB | 851 kB |
| Loading a new program | 138 ms | 61 ms | 54.8 ms |
| First request, middle of all addresses | 38.8 ms | 36.3 ms | 27.0 ms |
| Later requests, middle of all addresses | 12.4 ms | 9.5 ms | 7.9 ms |
| Later `/api/home` | 22.1 ms | 9.4 ms | 9.4 ms |

What still costs the time: on a first request the compiling and first run of pg (12 to 25 ms) and Express (8 to 18 ms); on later requests opening the database connection and its socket (4 to 9 ms). Our own queries and JSON are below 1 ms.

### Real TEST email (1 January 2027, 03:34–03:41 PKT, local database)

Sent with `npm run send-test` after all A and B checks were green (migrations 005 and 006 applied cleanly to the existing local database in 0.3 s).

- **Result:** exit code 0, **373.8 s** inside container (**376 s** wall time, goal `< 420 s`), **565 MiB** peak memory (goal `< 1 GB`), **76.6 KB** email size, **30 stories** (goal `>= 25`), **15** More headlines, **22** Read also links, **61 of 81** website cards marked shown (`BBC`: 36/51, `NDTV`: 17/20, `NPR`: 8/10; `dw` and `dw-urdu` timed out from this laptop).
- **Sections:** Lead 1 (World), Pakistan 10, World 10, Business 4, Technology 3, Sport 2, Entertainment 0. Zero duplicates; zero clearly wrong sections (one occupied-Kashmir avalanche story placed in Pakistan because "Kashmir" without "India" matches Pakistan rules).
- **Publisher groups:** `geo-jang` 17, `aaj` 15, `express-group` 7, `techjuice` 2, `white-house` 2, `global-voices` 1.
- **Gemini requests:** 35 used (`<= 35` cap), 2 failed (`No answer: HTTP 503 UNAVAILABLE` on `gemini-3.5-flash-lite`; 10 writing calls handled by fallback `gemini-3.1-flash-lite`).
- **AI text and "Why it matters" (goals missed without weakening safety checks):** **22/30 (73.3%)** had AI text (goal `>= 90%`) and **20/30 (66.7%)** overall had "Why it matters" (goal `>= 75%`), though **20/22 (90.9%)** of AI stories kept "Why it matters". Eight stories fell back to original text on try 2 under hard safety checks: 4 invented a number not in the source (`id` 273, 279, 283, 305), 3 omitted a named country/place in one language (`id` 255 India, 267 Pakistan, 290 Poland), and 1 omitted claim attribution (`id` 256 ISPR). Five of the 8 had only a single short `feed_summary` snippet, and fallback traffic ran on `gemini-3.1-flash-lite` after 503 errors on the main model.

## Repository restructure (31 December, branch `structure`, not merged or deployed)

Following `docs/briefs/RESTRUCTURE.md` with zero behaviour change:

- **Step 1:** Added root Prettier (`^3.10.3`), `.editorconfig`, `.git-blame-ignore-revs`, formatted all code, and broke up long SQL, comments, chains and nested ternaries.
- **Step 2:** Gave every Angular component its own folder with `.html`, `.scss`, `.spec.ts` and `.ts`, extracted all 15 inline templates/styles, and added missing specs (`58` spec files, `135` tests).
- **Step 3:** Reorganized `web/src/app/` into `core/`, `layout/`, `features/`, `shared/` and `testing/`, introduced `ApiService`, `demoInterceptor`, `@core/*`/`@layout/*`/`@features/*`/`@shared/*` aliases, and `web/dev/structure.test.js` (`59` spec files, `136` tests, `15/15` E2E scripts, `2/2` cloud tests, first page `+235` bytes gzip, pixel-compared `216` screenshots).
- **Step 4:** Organized `src/` and `tests/unit/` into domain subfolders (`text`, `feeds`, `matching`, `places`, `editions`, `ai`, `email`), split `ai-schema.js` (6 files) and `editor.js` (4 files), removed top-level `DAY_MS`/`storyTexts` collisions, added a bundled Code-node duplicate-declaration check (`187` unit/integration tests, `4/4` Docker pipeline tests, byte-for-byte identical email HTML and text).
- **Step 5:** Moved briefs into `docs/briefs/`, added `docs/structure.md`, and updated root, `docs/` and `web/` documentation.
- **Step 6:** Updated `.github/workflows/test.yml` with separate `news` and `website` jobs (read-only permissions, no secrets).

## Better email news (30 December, afternoon, pushed, not deployed)

The nine points of the owner are done: entries 64 to 80 in `docs/decisions.md`. Each point has a test in `tests/unit/editions/better-news.test.js`. Migration 005 only adds three functions. 174 unit and integration tests and 4 container tests pass.

Two real TEST emails with the local database:

| | 16:35 | 16:47 |
| --- | --- | --- |
| Stories, with AI text | 30, 29 | 30, 29 |
| Wrong section | 2 | 0 |
| Two events in one text | 1 | 0 |
| The same story twice, "Worldwide", picture posts | 0 | 0 |
| Gemini requests (failed) | 19 (3) | 21 (5) |
| Seconds, memory | 199 s, 593 MiB | 262 s, 598 MiB |

The faults of the first email were mostly in texts from before the change. They were repaired before the second one. In the second email three texts had smaller faults: another person in English than in Urdu, a number of deaths under a story about a court case, and "moon missions in the United States". They are repaired in code (entries 78 to 80) and checked with tests and with the saved names, not with a third email.

Known weak points:

- Some texts do not say on which day it happened. The rules ask for it, but the code does not check it.
- English and Urdu reports are joined only with words and names that the code knows. A join that the code refuses can leave two related stories, at most two per email.
- A wrong name that is in none of the sources is found only when the two languages differ.
- On the first day after the deployment, Gemini writes older unsent texts once more, inside the same limits.
- Geo and Global Voices could not be read from this computer (certificate error), so Render will have more World stories than these tests.

## Corrections after Part A (29 December, not deployed)

| Point | Result |
| --- | --- |
| Gemini limits | The account allows 500 requests a day and 15 a minute. `ai_daily_cap` 200, `ai_edition_cap` 35 (failed requests count), 5 seconds between requests |
| Order, lead, old news, missing facts, one website, original text, repeated headlines | Entries 49 to 56 in `docs/decisions.md` |
| Proof | 148 unit and integration tests, 4 container tests. Cloud test on the separate Neon branch at 20:22: exit code 0, 16 of 16 stories with AI text, 12 requests (4 failed), 306 s, 580 MiB. TEST email at 19:42: 24 stories, all with AI text, 16 requests (2 failed), 200 s, 555 MiB, 75 KB |

After that email only the choice of "More headlines" changed (reports about a story of the email). It ran once more with a recorded email: 24 of 24 with AI text, 6 requests, 114 s, 576 MiB. After that run one more rule for repeated headlines was added, checked with the tests and with the data of that evening.

Known weak points: deaths come only from sources that may go to Gemini. The Kashmir story said 5, while a restricted headline already said 19. "Reading version copies the source" is still the most common reason for a second try.

## Writing rules and sections (29 December, late evening, not deployed)

The owner approved the 19:42 email. After it: claims name their side, both languages have the same place, names and numbers, one Urdu word is corrected, and foreign news no longer lands in Pakistan (entries 59 to 62 in `docs/decisions.md`).

Proof: 152 unit and integration tests, 4 container tests. Real Gemini, 10 requests, no email: the Yemen strike, the Cuba strikes and the Rawalpindi shopkeeper. With the final rules all three were accepted in the first try, by the backup model. The main model answered 503 at that time and wrote only with earlier versions of the rules. The section rules were checked with tests and with titles from the feeds, not with Gemini.

Known weak point: the code compares places, names and digits, not every detail. In the Rawalpindi story only the English short version said "with sticks".

### Last test before the deployment (30 December, 01:21, not deployed)

A title that names a Pakistani leader, party or institution now stays in Pakistan (entry 63). 152 unit and integration tests and 4 container tests pass.

Real TEST email: 30 of 30 stories with AI text, 31 Gemini requests (5 failed), 422 s, 555 MiB, 90.1 KB. 22 of the 30 were accepted in the first try and 8 in the second. Of 30 more stories for later, 17 were written and 13 wait for the next edition.

Seen in this test: the story "bank deposits secure following cyberattacks in Pakistan" was in World. Gemini joined it to a story from 28 December that the old version had saved as world news without a country, and a joined story keeps the section of the main one. This can also happen after the deployment, mostly on the first day. Fixed later (entries 64 and 71).

The run was slower than before (263 to 323 s), with two answers 503 and two timeouts. The workflow is stopped after 600 s.

## Next phase, Part A: built and tested on this computer, not deployed

The brief is `docs/briefs/NEXT-PHASE.md`. Part B has not started. The code was not deployed, and no new source is on. The commits up to `e84e27d` are on GitHub: they were pushed on 29 December, not by the coding agent. Render then started to run every hour (first at 17:01), still with the old code and its old limits.

| Step | State | Proof |
| --- | --- | --- |
| A1 problems of the 15:00 edition | Done | Cause of the missing texts: Gemini answered 503, and one wrong entry threw away a whole answer. Now a backup model, single checks and a second try. "Why it matters" was left out by Gemini, not by the code: 0 of 8 before, 27 of 27 in the best test |
| A2 more text | Done | 11 pages and 14 full feed texts in one email of 27 stories. Agency reports are not opened |
| A3 two lengths | Done | 53 of 56 stories had both lengths in both languages |
| A4 collect every hour, two main sections | Done | 145 of 145 articles sorted, 56 stories written, 27 sent |
| A5 sources | Table in `docs/sources.md` | Checked from here. The check on Render is still open. All new sources are off |
| A6 limits | Measured | 263 to 323 s, at most 557 MiB. |
| A7 | Done | 131 unit and integration tests, 4 container tests, three real TEST emails, and `npm run cloud-test` on a separate Neon branch: exit code 0, 216 s, 535 MiB, 10 Gemini requests (3 without an answer), 50 articles sorted, 16 stories written and sent, all with AI text |

Estimates: Render $1 a month (about 1,370 minutes, below the minimum price). Gemini about 75 to 100 requests a day, limit 200. Database growth about 180 MB for articles, which then stays level because they are deleted after 90 days, and about 190 MB a year for stories.

Known weak points:

- One longer version (saved, not in the email) divided five deaths wrongly between two places. The code checks that numbers exist in the source, not that they are used correctly.
- Geo and Global Voices cannot be read from this computer (certificate error), so the tests had fewer World stories than Render will have.

Before the deployment (tested on 29 December with copies of the live database):

- Migration 004 changes no existing value. The configuration copy moved 7 stories and 13 sources from "region" to "world", removed the category "region", changed 9 settings and added 11 settings and 38 sources that are off. Articles, editions, story texts, poems and logs stayed the same.
- The live version (`d5996d0`) works on that database, also after the new version has run. It creates "region" again; stories that were moved stay in "world".
- Stories sorted by the live version have no country and no region. In the first day they appear under "other" regions, and one can stay in the wrong section. The limit per region no longer counts them (fixed after the cloud test, tested on a copy).
- How to deploy and go back: `docs/operations.md`.

| Milestone | State |
| --- | --- |
| 1 Foundation | **Done.** `n8n execute` proof in a clean 2 GB container: exit code 0, 55.4 s, 409 MiB |
| 2 Collector | **Done.** Enabled feeds collect cleanly; a second run adds no duplicates |
| 3 AI Editor | **Done.** Real Gemini answers in English and Urdu. Fallback works with Gemini switched off |
| 4 Publisher | **Done.** Real `[TEST]` email delivered via Gmail (`npm run send-test`, exit code 0, 146.5 s, 614 MiB). Duplicate sends prevented and tested |
| 5 Reliability | **Done.** Maintenance, alerts, catch-up, 90 unit/integration tests, 3 pipeline tests, GitHub Actions CI, docs |
| Express backend | **Done.** All six routes tested, and started once with the local database |
| 6 Cloud container | **Done.** `npm run cloud-test` with Neon: exit code 0, 135.3–222.8 s (before the next phase, with the live database), 526–635 MiB (`003_improvements.sql` applied, 23 enabled sources) |
| Post-live improvements (1–10 + review fixes) | **Done, awaiting approval to push.** Safe dedupe + English/Urdu number words + hints, edition freshness + importance/age ordering, tightened breaking-news vs list/round-up/trivia patterns with bounded story tie-breaker, optional `why_it_matters`, publisher grouping, terms-gated RSS summaries, 31px Urdu line height (verified at 375px phone width), one-time Render feed check (`--check-feeds`), Dawn/Dawn Images/Independent Urdu disabled (403 on Render) + 5 official Urdu suggestions documented, 25 verified Iqbal poems, GitHub Actions CI |
| 7 Live | Running; ready to push and redeploy after approval |

## Next steps

1. The owner approves the deployment. Then **Manual Deploy** in Render.
2. On Render, run the one-time feed check (`--check-feeds` or `CHECK_FEEDS_ONLY=1`), and choose sources from the table.
3. Part B only after several good live emails and a new approval.

## Not verified

- A workflow started by hand in the n8n editor (it needs an owner account). Import and comparison with the repository work.
- The email in the live Gmail web page and phone app (verified visually in headless Chrome at 375px phone width with zero horizontal overflow).
- Feeds from Render's network (`--check-feeds` container mode verified locally with 0 secrets; awaiting Render execution).
