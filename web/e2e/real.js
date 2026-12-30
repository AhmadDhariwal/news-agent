// What the owner does with real news: no sent email, 60 uneven stories.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { settle, visitedBefore } from './help.js';

const origin = process.env.REAL_ORIGIN;
const home = await (await fetch(origin + '/api/home')).json();
assert.equal(home.demo, true);
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });

async function run(width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  const issues = [];
  page.on('pageerror', (e) => issues.push(e.message));
  await page.addInitScript(visitedBefore, { hours: 12.4 });
  const axe = async (name) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    for (const v of violations) issues.push(`${name}: ${v.id} ${v.nodes[0].target.join(' ')}`);
  };
  await page.goto(origin + '/?lang=en');
  await page.waitForSelector('.lead .headline');

  // No sent email: no edition list, and the lead is important, not only new.
  assert.equal(await page.locator('.edition select').count(), 0);
  await page.getByText('Latest saved news').first().waitFor();
  assert.match(await page.locator('.lead .headline').textContent(), /60-day ceasefire/);

  // New stories: right numbers, last visit, and no mark on each story because most are new.
  const fresh = page.getByRole('button', { name: /^New since your last visit/ });
  const count = Number(/\((\d+)\)/.exec(await fresh.textContent())[1]);
  assert.equal(count, 38);
  assert.equal(await page.getByRole('button', { name: 'All (60)' }).count(), 1);
  assert.match(await page.locator('.news small').textContent(), /Last visit: .*\d:\d\d [AP]M/);
  assert.equal(await page.locator('.new').count(), 0);
  let requests = 0;
  page.on('request', (r) => (requests += r.url().includes('/api/home') ? 1 : 0));
  await page.getByRole('button', { name: 'Quick', exact: true }).click();
  await page.waitForSelector('brief-quick');
  assert.equal(await page.locator('brief-quick').count(), 60);
  await fresh.click();
  await page.waitForURL(/show=new/);
  assert.equal(await page.locator('brief-quick').count(), count);
  assert.equal(requests, 0, 'the same news is not loaded again');
  await axe('quick');
  await page.getByRole('button', { name: 'All (60)' }).click();
  await page.waitForURL((url) => !url.search.includes('show'));

  // An open summary only moves the stories below it.
  const second = page.locator('brief-quick').nth(1);
  const before = await second.boundingBox();
  await page.locator('brief-quick .open').first().click();
  await page.locator('brief-quick .summary p').first().waitFor();
  if (width >= 760) assert.deepEqual(await second.boundingBox(), before);

  // Save from Quick and Full view. The menu counts, and a short message appears.
  await page.locator('brief-save button').first().click();
  await page.locator('.toast').getByText('Saved', { exact: true }).waitFor();
  assert.equal(
    await page.locator('brief-save button').first().getAttribute('aria-pressed'),
    'true',
  );
  await page.getByRole('button', { name: 'Full', exact: true }).click();
  await page.waitForSelector('.band');
  assert.equal(await page.locator('.lead brief-save button').getAttribute('aria-pressed'), 'true');
  await page.locator('#World brief-save button:visible').first().click();
  await axe('full');
  await page.waitForFunction(() => !document.querySelector('.toast span'));
  if (width < 1100) {
    await page.getByRole('button', { name: /^More/ }).locator('visible=true').first().click();
    await page.locator('.drawer').getByText('Saved (2)').click();
  } else await page.locator('.sections').getByText('Saved (2)').click();
  await page.waitForURL(/\/saved/);
  await page.getByText('kept only in this browser').waitFor();
  await page.waitForSelector('.results .headline');
  assert.equal(await page.locator('.results .headline').count(), 2);
  // Removing keeps the story on the page, so that a mistake is easy to undo.
  await page.locator('brief-save button').first().click();
  await page.locator('.toast').getByText('Removed from saved stories').waitFor();
  assert.equal(await page.locator('.results .headline').count(), 2);
  // At the end of the page nothing lies half under the menu or the message.
  await page.waitForFunction(() => !document.querySelector('.toast span'));
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await axe('saved');
  await page.reload();
  await page.waitForSelector('.results .headline');
  assert.equal(await page.locator('.results .headline').count(), 1);

  // The section page counts all pages on the server.
  await page.goto(origin + '/pakistan?lang=en');
  await page.waitForSelector('.results .headline');
  assert.equal(await page.getByRole('button', { name: 'All (30)' }).count(), 1);
  const expected = home.stories.filter(
    (s) => s.category === 'pakistan' && Date.now() - Date.parse(s.created_at) < 12.4 * 3600000,
  ).length;
  const only = page.getByRole('button', { name: `New since your last visit (${expected})` });
  await only.click();
  await page.waitForURL(/show=new/);
  await page.waitForFunction(
    (n) => document.querySelectorAll('.results .headline').length === n,
    Math.min(20, expected),
  );

  await page.goto(origin + '/archive?lang=en');
  await page
    .getByText(
      'Every sent email is kept here automatically. None has been sent from this database yet.',
    )
    .waitFor();
  await axe('archive');

  // Paper always gets the full text of all stories, also from Quick view.
  await page.evaluate(() => localStorage.setItem('brief:quick', 'true'));
  await page.goto(origin + '/?lang=en');
  await page.waitForSelector('brief-quick');
  await page.emulateMedia({ media: 'print' });
  await page.waitForSelector('.band');
  assert.equal(await page.locator('.band .card').count(), 59);
  assert.equal(await page.locator('brief-save').first().isVisible(), false);
  await settle(page);
  assert.deepEqual(issues, []);
  await context.close();
  console.log(width, 'real news passed');
}
try {
  await Promise.all([360, 768, 1440].map(run));
} finally {
  await browser.close();
}
