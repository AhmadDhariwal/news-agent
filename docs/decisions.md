# Decisions

Newest last. Each entry says what was chosen and why.

1. **n8n 3.7.6** (28 Dec 2026). Docker Hub's `stable`, `latest` and `3.7.6` tags have the same digest. The npm tag `stable` still shows 2.x because n8n 3 is published only as a Docker image.
2. **Internal task runner mode.** One cloud container cannot use the separate runner container. n8n marks internal mode as deprecated and less isolated, but it only runs code from this repository. Check this again before any upgrade to a new major version.
3. **Code nodes may load Node's `url` module and nothing else.** n8n's Code node has no `URL` object. Environment access stays blocked.
4. **Local secrets are in `.env.local`**, written by `npm run setup`. The setup script never writes to `.env`.
5. **n8n never receives the project secrets as environment variables.** `cloud-run.js` gives it a short list of settings; secrets arrive as imported credentials only.
6. **Integration tests use PGlite**, PostgreSQL running inside Node.js. It needs no Docker and cannot reach Neon.
7. **AI usage is counted by Pacific date**, because Gemini resets its daily quota at midnight Pacific time.
8. **An edition that failed or has an unknown result is never resent automatically.** A missing email is better than two copies. An alert is raised instead.
9. **Missing or future feed dates count as the fetch time**, so a wrong date cannot keep a story at the top.
10. **Publisher AI rules are read strictly.** robots.txt rules against `Google-Extended` count as a ban on Gemini, because the free tier may train on input. Most large publishers are therefore `headline_only`. See `sources.md`.
11. **Poems are copied by `scripts/fetch-poems.js`** from the Diwan-e-Ghalib on Urdu Wikisource, with a link to the exact page revision. Couplets with footnotes or markup are left out.
12. **A small Express backend is in scope** (29 Dec 2026, decided by the owner; it was out of scope in the first brief). n8n still runs the whole pipeline. Express only reads the saved news, runs on 127.0.0.1, is not deployed, and is not part of the cloud image. The pipeline never calls it. `PROMPT.md` section 2a has the details.
13. **`PROMPT.md` was restored from the first request of the earlier session**, because it had never been saved as a file. Only the Express changes were added.
14. **n8n's rotating encryption key is switched off in the cloud container** (`N8N_ENV_FEAT_ENCRYPTION_KEY_ROTATION=false`). In n8n 3 only `n8n start` creates that key, so `import:credentials` fails on a new database with "No active encryption key found". Our key and database exist for one run only, so there is nothing to rotate. The local editor keeps the default.
15. **The image contains an empty, already migrated n8n database.** n8n needs about 30 seconds to create it. Every run works on a fresh copy in a temporary folder. It holds no credentials and no key.
16. **Workflows are imported and published while the image is built**, not in every run. n8n runs a sub-workflow from the command line only when it is published, and each n8n command needs up to 18 seconds. This replaces entry 15: the prepared database also holds the workflows, and placeholder credentials that every run overwrites. `N8N_USE_WORKFLOW_PUBLICATION_SERVICE=false` is needed, because otherwise only a running n8n server finishes publishing.
17. **Feeds are read with HTTP Request and `src/feed.js`**, not with the RSS or XML node. The RSS node has no timeout setting. The XML node loses a feed without an error when it cannot be read.
18. **`05 Ask Gemini` is an extra sub-workflow**, so counting, waiting, checking and the second try exist once.
19. **After two requests without an answer, Gemini is not asked again in that run.** Otherwise waiting could use up the 10 minutes.
20. **In the second try, the correct part of an answer is kept.** A forgotten article waits for the next edition, and a wrong story gets its original text.
21. **`cloud-run.js` holds no database connection while n8n works.** The first run with Neon failed because Neon closed the waiting connection.
22. **`npm run cloud-test` records the email instead of sending it**, and makes a test run, so nothing in Neon is marked as sent.
23. **Express is a development dependency.** The cloud image does not contain it. Each of its queries runs in a read-only transaction.
24. **Arab News and Middle East Eye are off.** They refuse the kind of connection n8n makes. Imitating another client would be working around a block.
25. **Automatic title merging is strict; other similar pairs become hints.** Two titles merge without AI only when trigram and word-order similarity are both at least `auto_merge_similarity` (0.78) and their normalized numbers/ordinals and direction words agree in English and Urdu. Otherwise AI-allowed articles go to Gemini separately with hints (`similar_articles` / `probably_same_as_story`), and `headline_only` articles are never hidden as repeats.
26. **Freshness and news quality govern the final choice.** Stories and headlines are filtered by published age (`edition_max_age_hours`: 18 h for 10:00, 8 h for other editions; `major_story_max_age_hours`: 24 h only for `importance >= 8`, all configurable). Stories are ordered by importance combined with age and editorial priority (breaking news above lists, yearly round-ups and trivia). Empty slots are never filled with old or weak news.
27. **`why_it_matters` is optional.** Schema, validation, prompt and email allow omitting it, and validation/rendering drop it when it only repeats the headline or `what_happened`.
28. **Multiple feeds from one publisher count as one source** (`sources.publisher`): all Geo feeds with Daily Jang (`geo-jang`), both Aaj feeds (`aaj`), Dawn with Dawn Images (`dawn`), and both BBC feeds (`bbc`).
29. **Unchanged RSS summaries for `headline_only` sources are opt-in per publisher (`sources.show_summary`).** Enabled only where terms permit personal RSS display without forbidding email (`bbc-world`, `bbc-urdu`, `dw`), shown unchanged up to 300 characters, and never sent to Gemini.
30. **Urdu body line height is 31px** (reduced from 38px; headings 36px, headlines 30px, poems 36px), checked at a 375px phone width with no horizontal overflow.
31. **Verified public-domain Allama Iqbal poems** (25 short poems from Urdu Wikisource with `{{PD-Pakistan}}` and `oldid` links) are fetched by `scripts/fetch-poems.js` alongside Ghalib.
32. **One-time Render feed check uses the existing container.** Passing `--check-feeds` (or `CHECK_FEEDS_ONLY=1`) to `scripts/cloud-run.js`, or running `npm run check-feeds:render`, tests disabled Middle East and Indian candidates (`render_check: true`) without touching Neon, Gemini or Gmail. Candidates stay off until verified.
33. **GitHub Actions CI (`.github/workflows/test.yml`)** runs `npm test` on push and pull request with top-level `permissions: { contents: read }`, `persist-credentials: false`, and no secrets.
34. **Dawn, Dawn Images and Independent Urdu are switched off** (`enabled: false`, `render_check: true`) because they return HTTP 403 on Render. We do not work around publisher blocks.

## Next phase, Part A (30 December 2026, decided by the owner in `NEXT-PHASE.md`)

35. **"No page scraping" becomes a limited rule.** One page of a selected story may be read when the source has `ai_mode: "full"` and `fetch_article: true`, and robots.txt allows the address. The text stays in memory. Everything in `NEXT-PHASE.md` A2 applies.
36. **The Code node may also load `http`, `https` and `dns`.** This replaces entry 3. n8n's HTTP Request node cannot check the network address behind a name, stop at 2 MB, or check every redirect. `src/article-reader.js` does all of that and has tests. Environment access stays blocked.
37. **Text for the AI is fetched at writing time, also from feeds.** The hourly collector still stores 500 characters. When stories are written, the feed is read once more and matched by address, so no full text is ever stored. All workflows that see text have execution saving switched off.
38. **Articles from news agencies use only their short summary.** `src/agency.js` reads the author field and the usual marks, such as "(Reuters)". If the credit is found only after a page was opened, the page text is thrown away.
39. **The missing explanations came from Gemini, not from our checks.** In the 15:00 edition both sorting requests and, before it, both writing requests ended with HTTP 503. A second model (`ai_fallback_model`) now answers when the first is not available. Each model has its own free quota.
40. **`05 Ask Gemini` asks each question once and can ask several at the same time.** The second try is now made by `02 AI Editor`, because only the missing or refused items are asked again, in smaller batches. This replaces the second try of entry 20.
41. **The editor has a deadline (`editor_max_seconds`).** After it no new request starts and the remaining stories use the original text. This replaces the "two unanswered requests" part of entry 19: now four in a row stop the questions for that run.
42. **One extra request joins stories about the same event** after sorting, because separate batches cannot see everything. Joined stories become one. Related stories with their own news stay, at most two per event in one email.
43. **The category "region" is part of "world".** Stories have a `country` and a `world_region`. Old rows are moved when the configuration is copied to the database.
44. **Restricted headlines are matched to our stories in code only** (`src/match.js`). It needs several rare shared words or a rare shared number, and no conflict in numbers, places or directions. When two stories fit equally well, nothing is matched.
45. **Coverage by major publishers raises the rank.** `major: true` marks them. Feeds of one group count once, and copies of the same agency report count once.
46. **Hourly runs: a source alert needs 12 failures in a row**, about half a day. Five was about 17 hours with seven runs a day, but would be 5 hours now.
47. **Fallback stories use one article only**, in its own language, with only its link and picture.
48. **`npm run cloud-test` uses a separate Neon branch only** (`CLOUD_TEST_DATABASE_URL`). It stops when that is missing or has the same host as the live database, also when only one of them has "-pooler". The live database can no longer be chosen from this computer. It writes at most 16 stories with at most 15 Gemini requests, because the live version uses the same Gemini account. This changes entry 22.
49. **Two limits for Gemini: 200 requests a day and 35 per edition**, or a fifth of the daily limit if that is lower. Failed requests count. Gemini's day starts at 13:00 in Karachi, so 10:00 and 11:00 are the last editions of its day, and five editions use at most 175.
50. **Stories of this email are finished first, with their second try.** Only then other good stories are written, with one try. One with a missing fact waits for the next edition. `editor_max_seconds` is 300 instead of 230, so that all rounds fit.
51. **Writing starts with the lead and then takes the sections in turn.** Before, one failed answer took the texts of a whole section.
52. **The lead is an event with an accepted AI text.** Gemini marks each story as `event` or `reaction`, and the code also checks the headline. The second try asks for the lead alone. If it fails, the best explained event becomes the lead.
53. **Old news:** when the main event is more than 7 days older than the article, the headline must have the new fact. Without a new fact, or after two bad headlines, the importance is at most 3, which is below the limit for the email.
54. **A reaction names its event and place, and deaths have their number** in both languages. The code compares this with the source. In the last try a story of this email is still used, with a note in `story_refusals`.
55. **At most 4 stories per email from one website that is not major**, 2 of them in Pakistan and 2 in Technology. A story that a major publisher also reports does not count.
56. **"More headlines" leaves out every report about a subject of the email**, also between English and Urdu, in code only (`src/match.js`). Doubtful headlines are left out, because there are enough others. Each text is read only once: the first version needed 71 seconds, and n8n stopped the step.
57. **Unsent original text gets another chance with Gemini** in the next edition.
58. **A source that is switched off is not used any more, also not its saved articles.** Sorting, joining, writing and the email all check it. Before, saved articles could still be used for a day. A finished text that also has other sources stays.
