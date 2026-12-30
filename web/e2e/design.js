import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo) throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
try {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 360 ? 844 : 1050 },
      colorScheme: 'light',
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    async function shot(name) {
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: 'shots/' + name + '-' + width + '.png' });
    }
    await page.goto(origin + '/?lang=both');
    await page.waitForSelector('.lead.card', { timeout: 15000 });
    await shot('today');
    await page.locator('.lead.card').click();
    await page.waitForSelector('article');
    await shot('story');
    await page.getByRole('button', { name: 'Urdu', exact: true }).click();
    await page.waitForSelector('article [lang=en]', { state: 'detached' });
    await shot('urdu');
    await page.getByRole('button', { name: 'انگریزی' }).click();
    await page.waitForSelector('article [lang=ur]', { state: 'detached' });
    await page.getByRole('button', { name: 'Dark theme' }).click();
    await shot('dark');
    await page.locator('.back').click();
    await page.locator('.edition select').selectOption('1');
    await page
      .getByText(/Mehrabad/)
      .first()
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await page.close();
  }
} finally {
  await browser.close();
}
