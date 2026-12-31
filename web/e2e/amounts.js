// Today with any number of stories: 0 to 30 in a section, 0 to 4 small sections, with and without
// pictures, long and short texts, one language or no text. The page must never have a hole.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { settle, visitedBefore } from './help.js';
import { faults, sizes } from './rules.js';

const origin = process.env.ORIGIN;
const { stories } = await (await fetch(origin + '/api/home')).json();
const pictures = stories.map((s) => s.image_url).filter((url) => url && !url.endsWith('missing'));
const SMALL = ['business', 'technology', 'sport', 'entertainment'];
const COUNTS = [0, 1, 2, 3, 5, 8, 11, 30];

const sentence = (length, word) =>
  (word + ' ')
    .repeat(length)
    .slice(0, length - 1)
    .trim() + '.';
const english = (length) => sentence(length, 'The council of Mehrabad opened a new library today');
const urdu = (length) =>
  sentence(length, 'مہر آباد میں نئی لائبریری آج کھل گئی ہے').slice(0, -1) + '۔';
/** 40, 170 and 400 letters, only English, only Urdu, no description, and no AI text. */
const TEXTS = [
  { en: english(40), ur: urdu(40) },
  { en: english(170), ur: urdu(170) },
  { en: `${english(200)} ${english(200)}`, ur: `${urdu(200)} ${urdu(200)}` },
  { en: english(170) },
  { ur: urdu(170) },
  { en: '', ur: '' },
];
let next = 1;
function make(category, index, withPicture) {
  const id = next++;
  const text = TEXTS[(id + index) % TEXTS.length];
  const copy = (headline, what) =>
    what === undefined ? null : { headline, what_happened: what, why_it_matters: '' };
  const time = new Date(Date.now() - id * 60000).toISOString();
  return {
    story_id: id,
    category,
    world_region: null,
    country: 'Norland',
    published_at: time,
    created_at: time,
    image_url: withPicture(index) ? pictures[id % pictures.length] : null,
    content_en: copy(`Library number ${id} opens in the old town of Mehrabad`, text.en),
    content_ur: copy(`مہر آباد کے پرانے شہر میں لائبریری نمبر ${id} کھل گئی`, text.ur),
    is_ai: true,
    is_update: false,
    sources: [{ name: 'Harbour Post', url: 'https://example.org/' + id }],
  };
}
const PICTURES = { all: () => true, some: (i) => i % 3 !== 1, none: () => false };

function answer({ main, small, pictures: kind }) {
  next = 1;
  const counts = { pakistan: main, world: main, ...small };
  const list = Object.entries(counts).flatMap(([category, count]) =>
    Array.from({ length: count }, (_, i) => make(category, i, PICTURES[kind])),
  );
  // As in an email: the first story of each section, then the second ones.
  list.sort((a, b) => a.story_id - b.story_id);
  const edition = { id: 6, date: '2026-12-29', slot: '21:00' };
  return { demo: true, editions: [edition], edition, totals: counts, stories: list };
}
const cases = [];
COUNTS.forEach((main, i) => {
  for (const [j, kind] of Object.keys(PICTURES).entries()) {
    const sections = SMALL.slice(0, (i + j) % 5);
    const small = Object.fromEntries(sections.map((id, k) => [id, [3, 1, 5, 2][(i + k) % 4]]));
    cases.push({ main, small, pictures: kind });
  }
});
// Every number of small sections with every number of stories.
for (let sections = 1; sections <= 4; sections++)
  for (const count of [1, 2, 3, 4, 5, 8, 11, 30])
    cases.push({
      main: 5,
      small: Object.fromEntries(SMALL.slice(0, sections).map((id) => [id, count])),
      pictures: ['some', 'all', 'none'][(sections + count) % 3],
    });

const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
let pagesChecked = 0;
async function run({ width, quick }) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.addInitScript(visitedBefore, { hours: 0.6, quick });
  let current;
  await page.route('**/api/home*', (route) => route.fulfill({ json: answer(current) }));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('requestfailed', (r) => errors.push(r.url() + ' ' + r.failure()?.errorText));
  const problems = [];
  for (const [index, one] of cases.entries()) {
    current = one;
    const lang = ['both', 'ur', 'en'][index % 3];
    await page.goto(`${origin}/?lang=${lang}`);
    const total = one.main * 2 + Object.values(one.small).reduce((sum, n) => sum + n, 0);
    await page.waitForSelector(total ? '.headline' : '.message').catch(async () => {
      const text = await page.evaluate(() => document.body.innerText.slice(0, 400));
      throw Error(`${width} ${JSON.stringify(one)}: no news. ${errors.join(' | ')} Page: ${text}`);
    });
    await settle(page);
    const label = [width, quick ? 'quick' : 'full', lang, JSON.stringify(one)].join(' ');
    for (const fault of await page.evaluate(faults)) problems.push(`${label}: ${fault}`);
    const shown = await page.locator('main [data-story]').count();
    let cols = 1;
    if (width >= 2200) cols = 5;
    else if (width >= 1500) cols = 4;
    else if (width >= 1100) cols = 3;
    else if (width >= 700) cols = 2;
    const quickMain = cols === 1 ? 3 : Math.max(3, cols) * 2;
    const quickSmall = cols === 1 ? 3 : Math.max(3, cols);
    const most = quick
      ? [one.main, one.main].reduce((sum, n) => sum + Math.min(n, quickMain), 0) +
        Object.values(one.small).reduce((sum, n) => sum + Math.min(n, quickSmall), 0)
      : total;
    if (shown !== most) problems.push(`${label}: ${shown} stories, not ${most}`);
    if (index % 8 === 0)
      for (const fault of await page.evaluate(sizes)) problems.push(`${label}: ${fault}`);
    pagesChecked++;
  }
  await page.close();
  return problems;
}
try {
  // Only some of the widths: WIDTHS=390,820 node e2e/run.js amounts.js
  const widths = (process.env.WIDTHS ?? '390,820,1100,1536,1920,2560').split(',').map(Number);
  const jobs = widths.flatMap((width) => [
    { width, quick: false },
    { width, quick: true },
  ]);
  const problems = [];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (jobs.length) problems.push(...(await run(jobs.shift())));
    }),
  );
  if (problems.length)
    throw Error(`${problems.length} faults\n${problems.slice(0, 60).join('\n')}`);
  console.log(pagesChecked, 'pages with different numbers of stories passed');
} finally {
  await browser.close();
}
