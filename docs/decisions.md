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
