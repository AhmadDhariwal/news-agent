// Tests feeds in config/sources.json.
// Default: checks all non-disabled sources and requires at least 12 working enabled sources (2 in
// Urdu).
// --render-candidates: one-time check for disabled Render candidates and for one article page of
// sources whose pages are read. It prints a table.
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { ROOT } from './lib/env.js';
import { candidateTable, checkSourcesReport, selectRenderCandidates } from './lib/feed-check.js';

const { values: options } = parseArgs({
  options: { 'render-candidates': { type: 'boolean', default: false } },
});

const sources = JSON.parse(await readFile(`${ROOT}config/sources.json`, 'utf8'));
let list;
if (options['render-candidates']) {
  list = selectRenderCandidates(sources);
} else {
  list = sources.filter((s) => s.ai_mode !== 'disabled');
}

const { results, lines } = await checkSourcesReport(list, Date.now(), {
  withPages: options['render-candidates'],
});
let outputLines = lines;
if (options['render-candidates']) outputLines = candidateTable(results);
for (const line of outputLines) console.log(line);

if (options['render-candidates']) {
  const working = results.filter((r) => r.ok);
  console.log(
    `\nRender candidate check: ${working.length} of ${results.length} reachable. None were enabled automatically.`,
  );
  console.log(
    'Before enabling any passing source, check its publisher terms ' +
      '(for AI and summary display) and record them in docs/sources.md.',
  );
  if (working.length === 0) process.exitCode = 1;
} else {
  const enabled = results.filter((r) => r.source.enabled);
  const working = enabled.filter((r) => r.ok);
  const urdu = working.filter((r) => r.source.language === 'ur');
  console.log(
    `\n${working.length} of ${enabled.length} enabled sources work, ${urdu.length} in Urdu.`,
  );
  if (working.length < 12 || urdu.length < 2) {
    console.log('At least 12 working sources, including 2 in Urdu, are needed.');
    process.exitCode = 1;
  }
}
