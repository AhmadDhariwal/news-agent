# Progress

Read this first when you continue the work. State on 1 January 2027.

## Small addition to better-accuracy (1 January 2027, branch `better-accuracy`, not merged or deployed)

The four additional points after `2f400b0` are done: entries 123 to 126 in `docs/decisions.md`, with failing-first tests in `tests/unit/editions/better-accuracy.test.js`. There is no migration and Gemini limits are unchanged.

- **Checks:** `npm run format:check` pass, `npm run build` pass, `npm test` **246 / 246** passed (including the 15-story Gemini-down check), `npm run test:pipeline` **5 / 5** passed, and `web/` passed (`format:check`, **61 files / 144 / 144** Angular tests, **7 / 7** API + structure tests, `npm run build` `116,711` bytes gzip, **2 / 2** Worker tests).

### Real TEST email sent through Gmail (1 January 2027, 16:20–16:25 in Karachi, local database)

Sent with `npm run send-test` (exit code `0`, `295 s`, `596 MiB` peak memory, `0` new migrations, edition `2027-01-01 15:00`, outside the 15-minute slot windows). `30` stories (all `30` with AI text, `0` without AI), `29` (97%) with "Why it matters", `15` headlines, `19` "Read also" links, `18` Gemini requests (`0` failed), `86.1 KB` HTML, cards `129` shown / `181` checked.

Every number of deaths in the 9 death-related stories was checked in memory against all 21 live source pages (all 21 returned HTTP 200):

- `23` militants and `18` soldiers (Noshki): matched on Aaj News English and Daily Jang.
- `65` dead (occupied Kashmir avalanche): matched on Aaj News Urdu, Daily Jang World and Express Urdu World (Aaj News English World's older URL reports `60`).
- `25` dead (heavy snowfall, Indian-occupied Kashmir): matched on Aaj News English, Aaj News Urdu and Daily Jang World.
- `12` dead (Israeli strikes in Gaza): matched on Aaj News English (Express Urdu's older report gives `10` including `2` children).
- `580` patients died in 2026 (Gaza Health Ministry): matched on Express Urdu.
- `4` dead (Central Sulawesi flash floods): matched on Aaj News English and Aaj News Urdu.
- `2` children killed (Karachi New Year aerial firing): matched on Aaj News English, Aaj News Urdu and Daily Jang.
- `11` terrorists killed (Khuzdar): matched on Aaj News English, Daily Jang and Express Urdu (Aaj News Urdu still links a Balochistan report saying `2` killed because its title names no district).
- `4` friends died (Swat car crash): matched on Daily Jang and Express Urdu.

Still not solved:

- The five Geo feeds and Global Voices still fail locally with `unable to verify the first certificate`.
- Aaj News Urdu's Balochistan report (`2` killed) is still linked under the Khuzdar (`11` killed) story because its title names only Balochistan.
- Two different people speaking on the same standoff ("Trump says..." / "Iran says...") can still stay as two stories.
- This TEST email had `0` stories without AI text and `0` updates (`updates: 0` on the local test run), so the live great-loss replacement and repeated `"What changed"` paths were verified by unit tests rather than triggered in this specific email.

## Better accuracy (1 January 2027, branch `better-accuracy`, not merged or deployed)

The nine points of the owner are done: entries 114 to 122 in `docs/decisions.md`, with tests in `tests/unit/editions/better-accuracy.test.js`, `tests/integration/web-api.test.js` and `tests/integration/editor-sql.test.js`. They failed on the old code. There is no migration. 193 unit, 49 integration and 5 container tests and the website checks pass.

### Real TEST email (1 January 2027, 15:17–15:22 in Karachi, local database)

It was recorded, not sent through Gmail. 30 stories, all with AI text, 28 (93%) with "Why it matters", 33 Gemini requests (0 failed), 83.5 KB, 331 s, 615 MiB. The first story is the operation in Noshki, and the 25 deaths in occupied Kashmir are in World. Nothing was sent from this database before, so "What changed" and the rule about the last first story were checked only by tests.

Every number of deaths was compared with the source pages after the run (two Business Recorder pages did not open). All are on the pages, with these faults, which are not corrected:

- Kashmir: the story says 25 deaths after a week of snow. A newer avalanche killed about 60 to 65 people. It was a story of its own; its AI text said 60, was refused because the newest report says 65, and the original text found no place in the full email.
- Khuzdar (11 killed) also lists an Aaj Urdu report about 2 killed in Kachhi as a source. The title names only Balochistan.
- Noshki has a "Read also" link to the total of both provinces (45 and 23). The title names no place, so the code cannot see it.
- "Trump says there is no immediate military plan" and "Iran says it is ready for war" are two stories, because two people speak.
- The five Geo feeds and Global Voices failed in this run: "unable to verify the first certificate".

## One event per story, claims, dates and prices (1 January 2027, branch `better-coverage`, not merged or deployed)

The eight points of the owner are done: entries 105 to 113 in `docs/decisions.md`, with tests in `tests/unit/editions/checked-facts.test.js` and `tests/pipeline/no-ai.test.js`.

**Why "Iran says it is ready for war" was missing at 04:12.** Not because of the limit of two stories per subject. Its story (262) also held reports about the oil price, and Gemini wrote it again as "Oil prices up 5%" in Business. A second story about Iran (377) was left out because its section was full. Market reports and the event are now separate stories.

### Real TEST email (1 January 2027, 09:11–09:16 in Karachi, empty local database)

| | Before (04:12) | Now | Goal |
| --- | --- | --- | --- |
| Stories | 30 | 28 | at least 25 |
| Without AI text | 0 | 1 | at most 3 |
| Without text below the headline | 0 | 0 | 0 |
| With "Why it matters" | 27 (90%) | 25 (89%) | at least 75% |
| Gemini requests (failed) | 24 (0) | 33 (0) | at most 35 |
| HTML | – | 75.4 KB | below 95 KB |
| Seconds, memory | 258 s, 619 MiB | 334 s, 578 MiB | |

No text was used again. Found by reading all 28 stories against their sources, and corrected after the email (checked by tests and on saved reports, not with a second email):

- 12: the reports were about the new petrol price, but the text was about Karachi University, because the page reader took a box with other news (entry 107). The petrol price was therefore missing.
- 23 (stampede in Peshawar) also showed two links to lists of showbiz weddings (entry 106).

Still wrong:

- The lead is a ceasefire dispute (importance 7), not the 18 soldiers killed in Noshki (importance 8). A newer feature about a family in Kyiv belongs to story 1 and made it look newer. The rule that a major loss leads only works against trade and policy stories.
- 36 does not say that the numbers come from ISPR, and its "Why it matters" also names Khyber Pakhtunkhwa. 37 is one report about both provinces and repeats the numbers of 36.
- 43 (IMF tax target) has only the Urdu original: "6 ہزار 532 ارب" is not understood as 6,532 billion, so both AI texts were refused wrongly.
- 97: one Bengali word in the Urdu "Why it matters" (up to three foreign words are allowed in the last try), and "earlier this month" means December.
- 17: "to visit Iran" in the English headline, while the sources say "likely".
- 18 is about occupied Kashmir but is in the Pakistan section.
- Two headlines are about the same vote on plans in Washington.
- DW and DW Urdu did not answer within 20 seconds in this run.

## The last try, numbers and original texts (1 January 2027, branch `better-coverage`, not merged or deployed)

The seven points of the owner are done: entries 96 to 104 in `docs/decisions.md`, with tests for each in `tests/unit/editions/last-try.test.js`. 167 unit, 48 integration and 5 container tests pass.

**Refused numbers of the earlier TEST email (stories 273, 279, 283, 305).** The refused texts were not saved and the old reason did not name the number, so the exact numbers cannot be proven. The old check already understood "$7 billion", "7 ارب", "سات ارب", "662 million" and "120.4 million". It wrongly refused the publication day of the report ("31 December", "2026"; likely for 273, 279 and 283), "66 کروڑ 20 لاکھ" (273), and "14 کروڑ 40 لاکھ" and "22 ارب 69 کروڑ" (305). These are corrected. The reason now names the number.

### Real TEST email (1 January 2027, 04:08–04:12 in Karachi, local database)

| | Before (03:34) | Now | Goal |
| --- | --- | --- | --- |
| Stories | 30 | 30 | at least 25 |
| Without AI text | 8 | 0 | at most 3 |
| Without text below the headline | – | 0 | 0 |
| With "Why it matters" | 20 (67%) | 27 (90%) | at least 75% |
| Gemini requests (failed) | 35 (2) | 24 (0) | at most 35 |
| Seconds, memory | 374 s, 565 MiB | 258 s, 619 MiB | |

12 of the 30 texts were written by the run before and used again, so an email from an empty start needs more requests.

Faults found by reading all 30 stories against their sources:

- 282: "three teams and seven other teams" in an eight-team event. It was a saved text from the earlier run. Saved texts are checked now too; this was tested after the email, not with a second one.
- 256 (lead): "Reports differ: ISPR reports 45 deaths" is wrong. 45 is the total of militants killed in two provinces. The short version does not name ISPR.
- 233: "25 dead" in the headline, while newer reports say about 60 feared or at least 65 dead. The story is about occupied Kashmir but is in the Pakistan section.
- 353: a claim of the White House (Cuba's drone program "neutralized") stands in the headline as a fact.
- 359: the diesel price was valid only until 31 December, and a newer report says petrol rose by Rs 2.
- 231: other articles (fireworks, a yearly review) were joined to a story about inflation.
- 354 and 279 may name the wrong day. The publication day counts as known, but it can differ from the day of the event.
- 352 is a yearly review of the cricket team, which `isRoundUp` does not find. 351 has Latin letters inside an Urdu name.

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
