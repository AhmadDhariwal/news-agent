import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo)
  throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
try {
  for (const width of [360, 768, 1024, 1280, 1440, 1680, 1920, 2560]) {
    const page = await browser.newPage({
      viewport: { width, height: { 1280: 800, 1440: 900, 1920: 1080 }[width] || 1000 },
    });
    for (const mode of ['both', 'en', 'ur']) {
      await page.goto(origin + '/?lang=' + mode);
      await page.waitForSelector('#Pakistan');
      const issues = await page.evaluate(async (mode) => {
        await document.fonts.ready;
        const errors = [];
        const rect = (q) => document.querySelector(q).getBoundingClientRect();
        const eq = (a, b, key) => {
          if (Math.abs(a - b) > 1) errors.push(key + ' ' + a + ' ' + b);
        };
        const l = mode === 'ur' ? 'right' : 'left',
          r = l === 'right' ? 'left' : 'right';
        const lead = rect('.lead'),
          pk = rect('#Pakistan'),
          world = rect('#World');
        eq(lead[l], rect('header')[l], 'start');
        eq(lead[l], pk[l], 'pakistan');
        eq(lead[r], world[r], 'world');
        if (innerWidth >= 1680) {
          eq(rect('#Business').top, lead.top, 'top');
          eq(rect('#Business')[r], rect('header')[r], 'end');
          eq(rect('#Business').width, pk.width, 'third');
        }
        if (mode === 'both') {
          if (innerWidth >= 760) {
            eq(rect('.lead .titles [lang=en]').left, pk.left, 'en');
            eq(rect('.lead .titles [lang=ur]').left, world.left, 'ur');
            eq(
              rect('.lead .titles [lang=en]').top,
              rect('.lead .titles [lang=ur]').top,
              'headline',
            );
          }
          for (const h of document.querySelectorAll('.columns h2')) {
            const markers = [...h.children].map((el) => {
              const mark = document.createElement('i');
              mark.style.display = 'inline-block';
              el.append(mark);
              return mark;
            });
            eq(...markers.map((el) => el.getBoundingClientRect().top), 'baseline');
            markers.forEach((el) => el.remove());
          }
        }
        if ([1280, 1440, 1920].includes(innerWidth) && rect('.lead .titles').bottom > innerHeight)
          errors.push('fold');
        if (document.documentElement.scrollWidth > innerWidth) errors.push('overflow');
        return errors;
      }, mode);
      if (mode === 'both' || mode === 'ur')
        await page.screenshot({ path: 'shots/grid-' + width + '-' + mode + '.png' });
      assert.deepEqual(issues, [], width + ' ' + mode + ' ' + issues);
      await page.locator('.lead .headline').press('Enter');
      await page.waitForSelector('footer');
      const bounds = await page.evaluate(() =>
        ['header', 'article', 'footer'].map((q) => {
          const { left, right } = document.querySelector(q).getBoundingClientRect();
          return [left, right];
        }),
      );
      for (const [x, y] of bounds)
        assert.ok(
          Math.abs(x - bounds[0][0]) <= 1 && Math.abs(y - bounds[0][1]) <= 1,
          JSON.stringify(bounds),
        );
    }
    console.log(width, 'passed');
    await page.close();
  }
} finally {
  await browser.close();
}
