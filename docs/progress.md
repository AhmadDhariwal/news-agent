# Progress

Read this first when you continue the work.

| Milestone | State |
| --- | --- |
| 1 Foundation | Written; schema, migrations, config sync and setup are tested. **Not verified: Compose, the image build and the `n8n execute` proof. Docker is not installed on this laptop.** |
| 2 Collector | Text, URL and date cleaning tested. 21 feeds pass `npm run check-feeds` from the laptop. No workflow yet |
| 3 AI Editor | Grouping, ranking and answer validation tested. No prompt or workflow yet |
| 4 Publisher | Edition timing, email rendering and 47 poems tested. No workflow yet |
| 5 Reliability | Not started |
| 6 Cloud container | `scripts/cloud-run.js` is written, not run |

## Next steps

1. When Docker works: build the image and run `tests/fixtures/smoke` in a clean container with `--memory=2g`, against the local PostgreSQL. This is the proof from milestone 1. Do not build workflows before it passes.
2. Test Al Jazeera, The Hindu and Indian Express from the container. This laptop's network resets those connections.
3. Write `prompts/editor.md`, the workflow templates and `scripts/build-workflows.js`. The build must remove `import` and `export`, and add `const { URL, URLSearchParams } = require('url')` to Code nodes.

## Facts already checked in the n8n 3.7.6 source

- Node versions: Postgres 2.9, Code 2, IF 2.4, Merge 3.3, HTTP Request 4.5, Send Email 2.2 (`emailSend`), RSS 1.2, Loop (`splitInBatches`) 3, Execute Sub-workflow 1.4 and its trigger 1.3, Wait 1.3.
- Postgres query parameters: use one expression that returns an array, `={{ [a, b] }}`. Missing values become NULL.
- The import commands catch their own errors. Check their exit codes in the smoke test.
