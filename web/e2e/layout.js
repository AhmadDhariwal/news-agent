import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo)
  throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
const widths = [320, 360, 430, 600, 768, 1024, 1280, 1440, 1920, 2560, 844];
let checked = 0;

async function check(page, kind, label, save) {
  await page.waitForSelector(kind === 'today' ? '.columns' : 'article');
  if (kind === 'today') {
    const visibleMissing = await page.locator('.columns .card:not(.extra-item) img[src$="/missing"]').count();
    if (visibleMissing) {
      await page.locator('.columns .card:not(.extra-item) img[src$="/missing"]').first().scrollIntoViewIfNeeded();
      await page.waitForFunction(() => !document.querySelector('.columns .card:not(.extra-item) img[src$="/missing"]'));
    }
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, 0);
    await Promise.all(
      [...document.images]
        .filter((i) => i.offsetParent !== null && i.getBoundingClientRect().top < innerHeight)
        .map((i) => i.decode().catch(() => {})),
    );
  });
  const issues = await page.evaluate(() => {
    const errors = [];
    if (document.querySelector('.columns')) {
      const visibleCards = [...document.querySelectorAll('.columns .card:not(.lead)')].filter(
        (c) => c.offsetParent !== null,
      );
      const expected = innerWidth < 760 ? 19 : 29;
      if (visibleCards.length !== expected)
        errors.push(`wrong visible list size ${visibleCards.length} != ${expected}`);
      for (const link of visibleCards) {
        const visibleIntros = [...link.querySelectorAll('.intro p')].filter(
          (p) => p.offsetParent !== null,
        );
        if (!visibleIntros[0]?.textContent.trim()) errors.push('missing summary');
        if (visibleIntros.length !== 1) errors.push('duplicate summary');
      }
      const pkBtn = document.querySelector('#Pakistan .more-section');
      if (innerWidth < 760 && (!pkBtn || pkBtn.offsetParent === null))
        errors.push('missing Show all button on phone');
      if (innerWidth >= 760 && pkBtn && pkBtn.offsetParent !== null)
        errors.push('Show all button visible on tablet/desktop');
    }
    if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal scroll');
    if (
      document.querySelector('.lead') &&
      innerHeight < 500 &&
      document.querySelector('.lead .titles').getBoundingClientRect().bottom > innerHeight
    )
      errors.push('landscape title');
    // Check Urdu headlines in Both mode start at the right edge of their row and stay inside their column.
    if (document.documentElement.dir === 'ltr') {
      for (const bdi of document.querySelectorAll('.titles [lang=ur]')) {
        if (bdi.offsetParent === null) continue;
        const r = bdi.getBoundingClientRect();
        const row = bdi.closest('.row')?.getBoundingClientRect();
        if (row && Math.abs(r.right - row.right) > 2)
          errors.push(`urdu right edge ${Math.round(r.right)} != ${Math.round(row.right)}`);
      }
    }
    const nodes = [
      ...document.querySelectorAll(
        '.titles bdi,.intro p,.row>p,.row.extra>div,small,.kicker,h1,h2:not(.extra h2),.sections a,.toolbar a,button,select,figcaption,img,.link:not(.lead)',
      ),
    ];
    // Sticky navigation occupies viewport coordinates. Verify clearance at the end of the document.
    const bar = document.querySelector('.phone');
    if (bar.getBoundingClientRect().height) {
      window.scrollTo(0, document.documentElement.scrollHeight);
      if (
        document.querySelector('main').getBoundingClientRect().bottom >
        bar.getBoundingClientRect().top + 1
      )
        errors.push('unreachable content behind navigation');
      window.scrollTo(0, 0);
    }
    const boxes = nodes
      .filter((n) => !bar.contains(n) && n.offsetParent !== null)
      .map((node) => [node, node.getBoundingClientRect()])
      .filter(([, r]) => r.width && r.height);
    for (const [a, r] of boxes) {
      if (r.right > innerWidth + 1 || r.left < -1) errors.push('offscreen ' + a.tagName);
      for (const [b, s] of boxes) {
        if (a === b || a.contains(b) || b.contains(a)) continue;
        if (
          Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 &&
          Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1
        )
          errors.push('collision ' + a.tagName + a.className + ' ' + b.tagName + b.className);
      }
    }
    return errors;
  });
  assert.deepEqual(issues, [], label + ' ' + issues);
  if (save) await page.screenshot({ path: 'shots/' + kind + '-' + label + '.png' });
  checked++;
}
try {
  for (const width of widths) {
    const height = width === 844 ? 390 : width < 600 ? 880 : width >= 1680 ? 1200 : 1050;
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(origin + '/?lang=both');
    await page.waitForSelector('.lead');
    for (const mode of ['Both', 'Urdu', 'English']) {
      const lang = { English: 'en', Urdu: 'ur', Both: 'both' }[mode];
      await page.locator('[data-lang=' + lang + ']').click();
      await page.waitForSelector('[data-lang=' + lang + '][aria-pressed=true]');
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark') await page.locator('.toolbar button').click();
        const label = [width, mode, theme].join('-');
        const save =
          [360, 768, 1440, 1920, 844].includes(width) &&
          (mode === 'Both' || (mode === 'Urdu' && width === 360));
        await check(page, 'today', label, save);
        await page.locator('.lead').click();
        await check(page, 'story', label, save);
        await page.locator('.back').click();
        await page.waitForSelector('.lead');
        if (theme === 'dark') await page.locator('.toolbar button').click();
      }
    }
    assert.deepEqual(errors, []);
    console.log(width, 'passed', checked);
    await page.close();
  }
} finally {
  await browser.close();
}
