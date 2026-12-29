import { chromium } from 'playwright';
import assert from 'node:assert/strict';
if (!(await (await fetch('http://localhost:4200/api/home')).json()).demo)
  throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
try {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const origin = 'http://localhost:4200';
    const issues = [];
    page.on('pageerror', (e) => issues.push(e.message));
    await page.goto(origin + '/?lang=both');
    await page.waitForSelector('.lead .headline');
    await page.getByRole('button', { name: 'Quick', exact: true }).click();
    await page.locator('.lead .intro').waitFor({ state: 'hidden', timeout: 4000 });
    await page.locator('.lead .expand').click();
    await page.locator('.lead .intro').waitFor();
    await page.getByRole('button', { name: 'Full', exact: true }).click();
    await page.keyboard.press('j');
    await page.keyboard.press('Enter');
    await page.waitForSelector('article h1');
    await page.keyboard.press('s');
    await page.waitForSelector('.next');
    await page.locator('.next').click();
    await page.waitForURL('**/story/52*');
    await page.keyboard.press('/');
    await page.waitForSelector('input[type=search]');
    await page.fill('input[type=search]', 'ٹرین');
    await page.waitForURL(/q=/);
    await page.waitForSelector('.results .headline');
    await page.goto(origin + '/saved?lang=both');
    await page.waitForSelector('.headline');
    await page.goto(origin + '/archive?lang=both');
    await page.locator('.archive a').last().click();
    await page.waitForURL('**/edition/1*');
    await page.waitForSelector('.results .headline');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('header').isVisible(), false);
    await page.emulateMedia({ media: 'screen' });
    await page.route('**/api/home', (route) => route.abort());
    await page.goto(origin + '/?lang=both');
    await page.getByText('Try again').waitFor();
    assert.deepEqual(issues, []);
    console.log(width, 'reading flow passed');
    await page.close();
  }
} finally {
  await browser.close();
}
