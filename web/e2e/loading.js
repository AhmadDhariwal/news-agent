// While a page loads nothing jumps, and pictures below the first screen load late.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { visitedBefore } from './help.js';

const demos = { tidy: process.env.ORIGIN, real: process.env.REAL_ORIGIN };
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });

/** Adds up every movement that the reader did not cause. */
function watchShifts() {
  window.moved = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.moved += entry.value;
  }).observe({ type: 'layout-shift', buffered: true });
}

async function run({ demo, width, quick, path }) {
  const page = await browser.newPage({ viewport: { width, height: width < 700 ? 844 : 900 } });
  await page.addInitScript(visitedBefore, { hours: 6, quick });
  await page.addInitScript(watchShifts);
  let pictures = 0;
  await page.route('**/api/pictures/**', async (route) => {
    pictures++;
    // A slow connection: the text is there long before the pictures.
    await new Promise((done) => setTimeout(done, 250));
    await route.continue();
  });
  await page.goto(demos[demo] + path);
  await page.waitForSelector('.headline, h1');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const label = [demo, width, quick ? 'quick' : 'full', path].join(' ');
  const { moved, all } = await page.evaluate(() => ({
    moved: window.moved,
    all: document.images.length,
  }));
  assert.ok(moved < 0.05, `${label}: the page moved by ${moved.toFixed(3)}`);
  if (path === '/') assert.ok(pictures < all, `${label}: ${pictures} of ${all} pictures at once`);
  // Scrolling to the end loads the others, again without a jump.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 40));
    }
  });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const later = await page.evaluate(() => window.moved);
  assert.ok(later < 0.05, `${label}: the page moved by ${later.toFixed(3)} while scrolling`);
  await page.close();
  return [label, moved.toFixed(3), later.toFixed(3), `${pictures}/${all}`].join('  ');
}
try {
  const jobs = [390, 820, 1440].flatMap((width) => [
    ...Object.keys(demos).flatMap((demo) => [
      { demo, width, quick: false, path: '/' },
      { demo, width, quick: true, path: '/' },
    ]),
    { demo: 'tidy', width, quick: false, path: '/world' },
    { demo: 'tidy', width, quick: false, path: '/story/51' },
  ]);
  const lines = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (jobs.length) lines.push(await run(jobs.shift()));
    }),
  );
  console.log(lines.sort().join('\n'));
} finally {
  await browser.close();
}
