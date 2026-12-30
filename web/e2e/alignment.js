import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { settle } from './help.js';
const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo) throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
async function run(width) {
  const page = await browser.newPage({
    viewport: { width, height: { 1280: 800, 1440: 900, 1920: 1080 }[width] || 1000 },
  });
  for (const mode of ['both', 'en', 'ur']) {
    await page.goto(origin + '/?lang=' + mode);
    await page.waitForSelector('#Pakistan');
    await settle(page);
    const issues = await page.evaluate((mode) => {
      const errors = [];
      const rect = (q) => document.querySelector(q).getBoundingClientRect();
      const eq = (a, b, key) => {
        if (Math.abs(a - b) > 1) errors.push(key + ' ' + a + ' ' + b);
      };
      // Every part of the page has the same two edges. The bands have the width of the window.
      const edges = [...document.querySelectorAll('header .wrap, main .wrap, footer .wrap')]
        .filter((wrap) => wrap.getClientRects().length)
        .map((wrap) => {
          const { left, right } = wrap.getBoundingClientRect();
          const style = getComputedStyle(wrap);
          return [left + parseFloat(style.paddingLeft), right - parseFloat(style.paddingRight)];
        });
      edges.forEach(([left, right], i) => {
        eq(left, edges[0][0], 'left ' + i);
        eq(right, edges[0][1], 'right ' + i);
      });
      // The name of a section starts at the edge of the text, and its link ends at the other one.
      const start = mode === 'ur' ? 'right' : 'left';
      const [left, right] = edges[0];
      const near = start === 'left' ? left : right;
      const far = start === 'left' ? right : left;
      for (const id of ['Pakistan', 'World']) {
        eq(rect(`#${id} h2 span`)[start], near, id);
        eq(rect(`#${id} brief-section-header a`)[start === 'left' ? 'right' : 'left'], far, id);
      }
      if (innerWidth >= 1100) {
        // Picture and text of the main story start together.
        eq(rect('.main .side').top, rect('.main .words').top, 'main story');
        eq(rect('.main .side')[start], near, 'main picture');
        const four = [...document.querySelectorAll('.four brief-card')];
        eq(four.length, 4, 'four stories');
        for (const card of four)
          eq(card.getBoundingClientRect().top, four[0].getBoundingClientRect().top, 'four');
      }
      if ([1280, 1440, 1920].includes(innerWidth) && rect('.lead .headline').bottom > innerHeight)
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
      ['header .wrap', 'main .wrap', 'footer .wrap'].map((q) => {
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
try {
  const waiting = [320, 360, 390, 768, 1024, 1280, 1366, 1440, 1536, 1920, 2560, 3440];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (waiting.length) await run(waiting.shift());
    }),
  );
} finally {
  await browser.close();
}
