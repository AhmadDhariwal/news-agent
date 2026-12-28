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
