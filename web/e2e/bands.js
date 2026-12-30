// The rows of stories on Today and on the section pages, in both demos, languages and views.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { choose, settle, visitedBefore } from './help.js';
import { faults, sizes } from './rules.js';

const demos = { tidy: process.env.ORIGIN, real: process.env.REAL_ORIGIN };
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
let pages = 0;

async function run({ demo, width, quick, broken }) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  await page.addInitScript(visitedBefore, { hours: 6, quick });
  if (broken) await page.route('**/api/pictures/**', (route) => route.abort());
  // Today at every width. The other pages use the same rows, so one width for each number of columns is enough.
  const others = ['/pakistan', '/world', '/category/business', '/edition/6', '/story/51'];
  const paths = broken
    ? ['/']
    : [
        '/',
        '/?show=new',
        ...([360, 768, 1280].includes(width)
          ? others.filter((path) => demo === 'tidy' || path !== '/edition/6')
          : []),
      ];
  for (const path of paths) {
    await page.goto(demos[demo] + path + (path.includes('?') ? '&' : '?') + 'lang=both');
    await page.waitForSelector('.headline, .message');
    for (const lang of ['both', 'en', 'ur']) {
      let loads = 0;
      const count = (request) => (loads += /\/api\/(?!pictures)/.test(request.url()) ? 1 : 0);
      page.on('request', count);
      await choose(page, lang);
      await settle(page);
      const label = [demo, width, quick ? 'quick' : 'full', path, lang].join(' ');
      assert.deepEqual(await page.evaluate(faults), [], label);
      assert.deepEqual(await page.evaluate(sizes), [], label);
      page.off('request', count);
      if (loads) assert.ok(false, label + ': another language loads the news again');
      pages++;
    }
  }
  await page.close();
}
try {
  const jobs = Object.keys(demos).flatMap((demo) =>
    [320, 360, 390, 768, 1024, 1280, 1366, 1440, 1536, 1920, 2560, 3440].flatMap((width) => [
      { demo, width, quick: false },
      { demo, width, quick: true },
      ...(demo === 'real' && [360, 768, 1536, 2560].includes(width)
        ? [{ demo, width, quick: false, broken: true }]
        : []),
    ]),
  );
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (jobs.length) await run(jobs.shift());
    }),
  );
  console.log(pages, 'pages without a hole');
} finally {
  await browser.close();
}
