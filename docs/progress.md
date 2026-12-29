# Progress

Read this first when you continue the work. State on 29 December 2026.

| Milestone | State |
| --- | --- |
| 1 Foundation | **Done.** `n8n execute` proof in a clean 2 GB container: exit code 0, 55.4 s, 409 MiB |
| 2 Collector | **Done.** Enabled feeds collect cleanly; a second run adds no duplicates |
| 3 AI Editor | **Done.** Real Gemini answers in English and Urdu. Fallback works with Gemini switched off |
| 4 Publisher | **Done.** Real `[TEST]` email delivered via Gmail (`npm run send-test`, exit code 0, 146.5 s, 614 MiB). Duplicate sends prevented and tested |
| 5 Reliability | **Done.** Maintenance, alerts, catch-up, 90 unit/integration tests, 3 pipeline tests, GitHub Actions CI, docs |
| Express backend | **Done.** All six routes tested, and started once with the local database |
| 6 Cloud container | **Done.** `npm run cloud-test` with Neon: exit code 0, 135.3–222.8 s, 526–635 MiB (`003_improvements.sql` applied, 23 enabled sources) |
| Post-live improvements (1–10 + review fixes) | **Done, awaiting approval to push.** Safe dedupe + English/Urdu number words + hints, edition freshness + importance/age ordering, tightened breaking-news vs list/round-up/trivia patterns with bounded story tie-breaker, optional `why_it_matters`, publisher grouping, terms-gated RSS summaries, 31px Urdu line height (verified at 375px phone width), one-time Render feed check (`--check-feeds`), Dawn/Dawn Images/Independent Urdu disabled (403 on Render) + 5 official Urdu suggestions documented, 25 verified Iqbal poems, GitHub Actions CI |
| 7 Live | Running; ready to push and redeploy after approval |

## Next steps

1. Review the results and approve pushing to `origin/main` (then **Manual Deploy** in Render).
2. On Render, run the one-time feed check (`--check-feeds` or `CHECK_FEEDS_ONLY=1`) for Al Jazeera, The Hindu, The Indian Express and the extra Indian sources before turning any of them on.

## Not verified

- A workflow started by hand in the n8n editor (it needs an owner account). Import and comparison with the repository work.
- The email in the live Gmail web page and phone app (verified visually in headless Chrome at 375px phone width with zero horizontal overflow).
- Feeds from Render's network (`--check-feeds` container mode verified locally with 0 secrets; awaiting Render execution).
