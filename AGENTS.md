# Notes for coding agents

Read `docs/structure.md`, `docs/progress.md`, `docs/decisions.md`, `docs/briefs/NEXT-PHASE.md` and `docs/briefs/PROMPT.md` first. Fetched article text stays in memory: never save, log or commit it.

- Never print, log or commit values from `.env` or `.env.local`.
- Tests never touch Neon, call Gemini or send email.
- Do not edit `workflows/dist/`. Edit `workflows/templates/`, `src/`, `prompts/` or `templates/`, then run `npm run build`. A unit test fails when `dist` is old.
- In code that goes into n8n, use only `import { name } from '...'` and `export` in front of a declaration. The build copies the source into the Code node, so two files in one node must not share a top-level name.
- Applied migrations in `database/migrations/` never change. Add a new numbered file.
- Only sources with `ai_mode: "full"` may reach Gemini. `onlyAiAllowed` in `src/ai/allowed.js` enforces this.
- An edition is never sent twice, also not after an unclear error.
- The pipeline must not depend on `server/`. Express is a development dependency and not in the cloud image.
- The n8n version is written in `Dockerfile`, `compose.yaml` and `docs/decisions.md`. Keep them the same.
- In `web/`, every component has its own folder with `.html`, `.scss`, `.spec.ts` and `.ts`, with no inline `template:` or `styles:`. `web/dev/structure.test.js` enforces this.
