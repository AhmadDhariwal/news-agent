// Copies the opening couplets of Ghalib's ghazals from Urdu Wikisource into config/poems.json.
// The words are never changed. Couplets with footnotes or wiki markup are left out.
import { writeFile } from 'node:fs/promises';
import { ROOT } from './lib/env.js';
import { USER_AGENT } from './lib/feed-check.js';

const BOOK = 'دیوان غالب/غزلیات/';
const PAGES = [
  'ردیف الف/ردیف الف غزل 1 تا 15', 'ردیف الف/ردیف الف غزل 16 تا 30', 'ردیف الف/ردیف الف غزل 31 تا 45',
  'ردیف الف/ردیف الف غزل 46 تا 60', 'ردیف د تا ز', 'ردیف ل تا م', 'ردیف ن', 'ردیف و', 'ردیف ے',
].map((name) => BOOK + name);
const PER_PAGE = 6;

const url = new URL('https://ur.wikisource.org/w/api.php');
url.search = new URLSearchParams({
  action: 'query', prop: 'revisions', rvprop: 'content|ids', rvslots: 'main', format: 'json', formatversion: '2', titles: PAGES.join('|'),
}).toString();
const response = await fetch(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(30000) });
if (!response.ok) throw new Error(`Wikisource returned ${response.status}`);
const { query } = await response.json();

const poems = [];
for (const page of query.pages) {
  if (page.missing) throw new Error(`Page not found: ${page.title}`);
  const revision = page.revisions[0];
  const sections = revision.slots.main.content.split(/^==\s*([\d۰-۹]+)\s*\.?\s*==\s*$/m);
  let taken = 0;
  for (let i = 1; i + 1 < sections.length && taken < PER_PAGE; i += 2) {
    const couplet = sections[i + 1].trim().split(/\n\s*\n/)[0];
    const lines = couplet.split(/<br\s*\/?>/i).map((/** @type {string} */ line) => line.trim());
    const isClean = lines.length === 2 && lines.every((/** @type {string} */ line) => /^[\u0600-\u06ff\u200c\u200d\s،؛؟!:'‘’“”"().-]{12,90}$/.test(line));
    if (!isClean) continue;
    poems.push({
      poet: 'مرزا اسد اللہ خان غالب', title: `غزل ${sections[i]}`, body: lines.join('\n'), language: 'ur',
      source_url: `https://ur.wikisource.org/w/index.php?oldid=${revision.revid}`,
    });
    taken += 1;
  }
  console.log(`${page.title}: ${taken}`);
}
if (poems.length < 30) throw new Error(`Only ${poems.length} couplets passed the checks`);
await writeFile(`${ROOT}config/poems.json`, `[\n${poems.map((poem) => `  ${JSON.stringify(poem)}`).join(',\n')}\n]\n`);
console.log(`Saved ${poems.length} couplets to config/poems.json`);
