import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { choose, settle, theme } from './help.js';

const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo) throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
const widths = [320, 360, 390, 768, 1024, 1280, 1366, 1440, 1536, 1920, 2560, 3440, 844];
let checked = 0;

async function check(page, kind, label, save) {
  await page.waitForSelector(kind === 'today' ? '.band' : 'article');
  await settle(page);
  const issues = await page.evaluate(() => {
    const errors = [];
    window.scrollTo(0, 0);
    const today = document.querySelector('.band');
    if (today) {
      const cards = [...document.querySelectorAll('main .card:not([data-card])')];
      // The email is complete at every width: 30 stories, two of them about the same event.
      if (cards.length !== 29) errors.push('not all stories: ' + cards.length);
      for (const card of cards)
        if (card.querySelectorAll('.what').length < 1) errors.push('missing summary');
      const outside = [...document.querySelectorAll('main .card[data-card]')];
      if (outside.length < 2) errors.push('missing publisher cards: ' + outside.length);
      for (const card of outside) {
        if (!card.querySelector('.label')?.textContent.trim()) errors.push('card without label');
        if (!card.querySelector('.headline')?.textContent.trim())
          errors.push('card without headline');
      }
    }
    if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal scroll');
    if (
      today &&
      innerHeight < 500 &&
      document.querySelector('.lead .side').getBoundingClientRect().top > innerHeight
    )
      errors.push('landscape: the news starts too late');
    // In Both, every Urdu text ends at the right edge of its column.
    if (document.documentElement.dir === 'ltr')
      for (const text of document.querySelectorAll('.card .also, .card .second .what')) {
        const edge = text.closest('brief-text').getBoundingClientRect().right;
        if (Math.abs(text.getBoundingClientRect().right - edge) > 2) errors.push('urdu right edge');
      }
    // Sticky navigation occupies viewport coordinates. Verify clearance at the end of the document.
    const bar = document.querySelector('.phone');
    if (bar.getBoundingClientRect().height) {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const end = document.querySelector('footer a').getBoundingClientRect().bottom;
      if (end > bar.getBoundingClientRect().top + 1)
        errors.push('unreachable content behind navigation');
      if (Math.abs(bar.getBoundingClientRect().bottom - innerHeight) > 1)
        errors.push('the bar is not at the bottom');
      window.scrollTo(0, 0);
    }
    const nodes = [
      ...document.querySelectorAll(
        '.headline,.also,.what,.why,small,.label,h1 span,h2 span,.sections a,.toolbar a,button,select,figcaption,img',
      ),
    ];
    const boxes = nodes
      .filter((n) => !bar.contains(n) && n.offsetParent !== null)
      .map((node) => [node, node.getBoundingClientRect()])
      .filter(([, r]) => r.width && r.height);
    // The menu of a tablet scrolls sideways, so its last names lie outside of the window.
    const inMenu = (node) => node.closest('.sections');
    for (const [a, r] of boxes) {
      if (!inMenu(a) && (r.right > innerWidth + 1 || r.left < -1))
        errors.push('offscreen ' + a.tagName + a.className);
      for (const [b, s] of boxes) {
        if (a === b || a.contains(b) || b.contains(a)) continue;
        // The lines of Urdu are high, and the touch area of the bookmark is larger than its icon.
        const x = Math.min(r.right, s.right) - Math.max(r.left, s.left);
        const y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
        if (x > 1 && y > 4)
          errors.push(`collision ${a.tagName}${a.className} ${b.tagName}${b.className}`);
      }
    }
    return [...new Set(errors)];
  });
  assert.deepEqual(issues, [], label + ' ' + issues);
  if (save) await page.screenshot({ path: 'shots/' + kind + '-' + label + '.png' });
  checked++;
}
async function run(width) {
  const height = width === 844 ? 390 : width < 600 ? 880 : width >= 1680 ? 1200 : 1050;
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(origin + '/?lang=both');
  await page.waitForSelector('.lead .headline');
  for (const mode of ['Both', 'Urdu', 'English']) {
    const lang = { English: 'en', Urdu: 'ur', Both: 'both' }[mode];
    await choose(page, lang);
    for (const colours of ['light', 'dark']) {
      await theme(page, colours);
      const label = [width, mode, colours].join('-');
      const save =
        [360, 768, 1440, 1920, 844].includes(width) &&
        (mode === 'Both' || (mode === 'Urdu' && width === 360));
      await check(page, 'today', label, save);
      await page.locator('.lead .headline').click();
      await check(page, 'story', label, save);
      await page.locator('.back').click();
      await page.waitForSelector('.lead .headline');
    }
  }
  assert.deepEqual(errors, []);
  console.log(width, 'passed', checked);
  await page.close();
}
try {
  const waiting = [...widths];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (waiting.length) await run(waiting.shift());
    }),
  );
} finally {
  await browser.close();
}
