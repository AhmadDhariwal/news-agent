// Tests every page across all 13 viewports (320..3440 px and 844x390), English/Urdu/Both, Full/Quick.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { choose, settle, visitedBefore } from './help.js';
import { faults, sizes } from './rules.js';

const origin = process.env.ORIGIN || 'http://localhost:4200';
const realOrigin = process.env.REAL_ORIGIN;
mkdirSync('shots/matrix', { recursive: true });

const VIEWPORTS = [
  { width: 320, height: 844 },
  { width: 360, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 900 },
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1536, height: 864 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1080 },
  { width: 3440, height: 1080 },
  { width: 844, height: 390 },
];

const PAGES = [
  { name: 'today', path: '/', views: true },
  { name: 'pakistan', path: '/pakistan', views: true },
  { name: 'world', path: '/world', views: true },
  { name: 'business', path: '/category/business', views: true },
  { name: 'technology', path: '/category/technology', views: true },
  { name: 'sport', path: '/category/sport', views: true },
  { name: 'entertainment', path: '/category/entertainment', views: true },
  { name: 'headlines', path: '/headlines', views: false },
  { name: 'search', path: '/search?q=%D9%B9%D8%B1%DB%8C%D9%86', views: true },
  { name: 'archive', path: '/archive', views: false },
  { name: 'edition', path: '/edition/6', views: true },
  { name: 'saved', path: '/saved', views: true },
  { name: 'story', path: '/story/51', views: false },
];

const SHOT_WIDTHS = new Set([360, 768, 1024, 1440, 1536, 1920, 2560, 3440, 844]);
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
const problems = [];
let checks = 0;

async function setView(page, quick) {
  const button = page.getByRole('button', { name: quick ? 'Quick' : 'Full', exact: true });
  const urButton = page.getByRole('button', { name: quick ? 'مختصر' : 'تفصیل', exact: true });
  const target = (await button.count()) ? button : urButton;
  if (!(await target.count())) return;
  if ((await target.getAttribute('aria-pressed')) !== 'true') {
    await target.click();
    await page.waitForTimeout(40);
  }
}

async function runViewport({ width, height }) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: 'light' });
  const page = await context.newPage();
  await page.addInitScript(visitedBefore, { hours: 6, quick: false });
  page.on('pageerror', (err) => problems.push(`${width}x${height} pageerror: ${err.message}`));

  // Save two stories so /saved has cards to check.
  await page.goto(`${origin}/story/51?lang=en`);
  await page.waitForSelector('article h1');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.goto(`${origin}/story/52?lang=en`);
  await page.waitForSelector('article h1');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  for (const spec of PAGES) {
    const sep = spec.path.includes('?') ? '&' : '?';
    await page.goto(`${origin}${spec.path}${sep}lang=both`);
    await page.waitForSelector(
      spec.name === 'story'
        ? 'article h1'
        : spec.name === 'headlines'
          ? '.external'
          : spec.name === 'archive'
            ? '.day a'
            : '.headline, .message',
      { timeout: 12000 },
    );

    const viewModes = spec.views ? [false, true] : [false];
    for (const quick of viewModes) {
      if (spec.views) await setView(page, quick);
      for (const lang of ['both', 'en', 'ur']) {
        await choose(page, lang);
        await settle(page);
        const label = `${width}x${height} ${spec.name} ${quick ? 'quick' : 'full'} ${lang}`;
        const found = await page.evaluate(faults);
        for (const f of found) problems.push(`${label}: ${f}`);
        if (lang === 'both' || (spec.name === 'today' && width === 360)) {
          for (const s of await page.evaluate(sizes)) problems.push(`${label} size: ${s}`);
        }
        // Check no why_it_matters leaked into collapsed cards.
        const leakedWhy = await page.locator('.card:not(.open) .why').count();
        if (leakedWhy > 0)
          problems.push(`${label}: ${leakedWhy} why_it_matters shown without label`);
        // Capture key screenshots for visual inspection.
        if (spec.name === 'today' && SHOT_WIDTHS.has(width) && lang === 'both') {
          await page.screenshot({
            path: `shots/matrix/today-${width}x${height}-${quick ? 'quick' : 'full'}-both.png`,
          });
        }
        if (
          spec.name === 'story' &&
          (width === 1920 || width === 2560 || width === 360) &&
          lang === 'both'
        ) {
          await page.screenshot({ path: `shots/matrix/story-${width}x${height}-both.png` });
        }
        if (spec.name === 'headlines' && (width === 1536 || width === 2560) && lang === 'both') {
          await page.screenshot({ path: `shots/matrix/headlines-${width}x${height}-both.png` });
        }
        checks++;
      }
    }
  }

  // Also check real demo (no sent email) footer & Today at key widths.
  if (realOrigin && SHOT_WIDTHS.has(width)) {
    await page.goto(`${realOrigin}/?lang=both`);
    await page.waitForSelector('.headline');
    await setView(page, false);
    await settle(page);
    const footerText = (await page.locator('footer').textContent()) ?? '';
    if (footerText.includes('Today shows the newest email')) {
      problems.push(`${width}x${height} real demo footer mentions newest email`);
    }
    for (const f of await page.evaluate(faults))
      problems.push(`${width}x${height} real full: ${f}`);
    if ([1024, 1536, 1920, 2560].includes(width)) {
      await page.screenshot({ path: `shots/matrix/real-${width}x${height}-full-both.png` });
    }
    await setView(page, true);
    await settle(page);
    for (const f of await page.evaluate(faults))
      problems.push(`${width}x${height} real quick: ${f}`);
    if ([1536, 1920, 2560].includes(width)) {
      await page.screenshot({ path: `shots/matrix/real-${width}x${height}-quick-both.png` });
    }
  }

  await context.close();
  console.log(`${width}x${height} checked`);
}

try {
  const waiting = [...VIEWPORTS];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (waiting.length) await runViewport(waiting.shift());
    }),
  );
  if (problems.length) {
    throw new Error(`${problems.length} matrix faults:\n${problems.slice(0, 60).join('\n')}`);
  }
  console.log(`${checks} page-viewport-mode checks passed across all 13 viewports`);
} finally {
  await browser.close();
}
