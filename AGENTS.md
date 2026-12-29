# Notes for coding agents

Read `NEXT-PHASE.md`, `PROMPT.md`, `docs/progress.md` and `docs/decisions.md` first. Fetched article text stays in memory: never save, log or commit it.

- Never print, log or commit values from `.env` or `.env.local`.
- Tests never touch Neon, call Gemini or send email.
- Do not edit `workflows/dist/`. Edit `workflows/templates/`, `src/`, `prompts/` or `templates/`, then run `npm run build`. A unit test fails when `dist` is old.
- In code that goes into n8n, use only `import { name } from '...'` and `export` in front of a declaration. The build copies the source into the Code node.
- Applied migrations never change. Add a new numbered file.
- Only sources with `ai_mode: "full"` may reach Gemini. `onlyAiAllowed` in `src/ai-schema.js` enforces this.
- An edition is never sent twice, also not after an unclear error.
- The pipeline must not depend on `server/`. Express is a development dependency and not in the cloud image.
- The n8n version is written in `Dockerfile`, `compose.yaml` and `docs/decisions.md`. Keep them the same.
