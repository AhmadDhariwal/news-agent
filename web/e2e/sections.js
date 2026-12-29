import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo)
  throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
try {
  for (const width of [360, 768, 1440, 1920]) {
    const page = await browser.newPage({ viewport: { width, height: width < 600 ? 880 : 1100 } });
    await page.goto(origin + '/?lang=both');
    await page.waitForSelector('.columns');
    await page.evaluate(async () => {
      document.querySelector('.columns').scrollIntoView();
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter((i) => i.offsetParent !== null && i.getBoundingClientRect().top < innerHeight)
          .map((i) => i.decode().catch(() => {})),
      );
      document.querySelector('.columns').scrollIntoView();
    });
    await page.screenshot({ path: 'shots/sections-' + width + '.png' });
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      String(width),
    );
    await page.locator('.lead').click();
    await page.waitForSelector('article');
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      String(width),
    );
    await page.close();
    console.log(width, 'large text passed');
  }
} finally {
  await browser.close();
}
