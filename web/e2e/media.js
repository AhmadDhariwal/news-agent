import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo) throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
  let requests = 0;
  await page.route('https://www.youtube-nocookie.com/**', (route) => {
    requests++;
    assert.equal(route.request().url(), 'https://www.youtube-nocookie.com/embed/Fake_Id-123');
    return route.fulfill({ contentType: 'text/html', body: 'Offline test' });
  });
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (!['/api/home', '/api/stories/51'].includes(url.pathname)) return route.continue();
    const response = await route.fetch();
    const json = await response.json();
    const item = json.stories?.[0] ?? json;
    item.video = { youtube_id: 'Fake_Id-123', title: 'Test only', channel: 'Demo channel' };
    await route.fulfill({ response, json });
  });
  await page.goto(origin + '/?lang=both');
  await page.waitForSelector('.lead small:has-text("Video")');
  await page.locator('.lead .headline').click();
  await page.waitForSelector('.play');
  assert.equal(await page.locator('iframe').count(), 0);
  assert.equal(requests, 0);
  assert.equal(await page.locator('figcaption').count(), 0);
  await page.locator('.play').click();
  await page.waitForSelector('iframe[src]');
  await page.waitForLoadState('networkidle');
  assert.equal(requests, 1);
  await page.goto(origin + '/story/52');
  await page.waitForSelector('figcaption:has-text("Picture: Harbour Post")');
  await page.goto(origin + '/story/56');
  await page.waitForSelector('article');
  await page.waitForFunction(() => !document.querySelector('article figure'));
  assert.equal(await page.locator('figcaption').count(), 0);
  console.log('Click-only video, image credits and broken picture passed');
} finally {
  await browser.close();
}
