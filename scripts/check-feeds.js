// Tests every feed in config/sources.json, including the ones that are switched off.
import { readFile } from 'node:fs/promises';
import { ROOT } from './lib/env.js';
import { checkSource } from './lib/feed-check.js';

const sources = JSON.parse(await readFile(`${ROOT}config/sources.json`, 'utf8'));
const active = sources.filter((/** @type {any} */ s) => s.ai_mode !== 'disabled');
const results = await Promise.all(active.map(async (/** @type {any} */ source) => ({ source, ...(await checkSource(source, Date.now())) })));

for (const { source, ok, detail } of results) {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${source.enabled ? 'on ' : 'off'} ${source.ai_mode.padEnd(13)} ${source.id.padEnd(18)} ${detail}`);
}
const enabled = results.filter((r) => r.source.enabled);
const working = enabled.filter((r) => r.ok);
const urdu = working.filter((r) => r.source.language === 'ur');
console.log(`\n${working.length} of ${enabled.length} enabled sources work, ${urdu.length} in Urdu.`);
if (working.length < 12 || urdu.length < 2) {
  console.log('At least 12 working sources, including 2 in Urdu, are needed.');
  process.exitCode = 1;
}
