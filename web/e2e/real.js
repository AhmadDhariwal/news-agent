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

  // No sent email: no edition list, footer does not claim newest email, and the lead is important.
  assert.equal(await page.locator('.edition select').count(), 0);
  await page.locator('.edition').getByText('Latest saved news').waitFor();
  assert.ok(
    !(await page.locator('footer').textContent()).includes('Today shows the newest email'),
    'footer must not say Today shows the newest email when none was sent',
  );
  assert.match(await page.locator('.lead .headline').textContent(), /60-day ceasefire/);

  // Without an email each section has a limit: 10 in Pakistan and World, 4 in the others.
  const shown = page.locator('main [data-story]');
  const total = await shown.count();
  assert.ok(total > 30 && total < 60, String(total));
  // New stories: right numbers, since when, and no mark on each story because most are new.
  const fresh = page.locator('button.news');
  const words = (await fresh.textContent()).replace(/\s+/g, ' ').trim();
  assert.match(words, /^\d+ new since .*\d:\d\d [AP]M$/);
  const count = parseInt(words);
  assert.equal(await page.locator('.new').count(), 0);
  let requests = 0;
  page.on('request', (r) => (requests += r.url().includes('/api/home') ? 1 : 0));
  await fresh.click();
  await page.waitForURL(/show=new/);
  await fresh.getByText('Show all ' + total, { exact: true }).waitFor();
  assert.equal(await shown.count(), count, 'the number of new stories is right');
  await page.getByRole('button', { name: 'Quick', exact: true }).click();
  await page.waitForSelector('brief-quick-view');
  assert.equal(await shown.count(), count, 'also in Quick view');
  assert.equal(requests, 0, 'the same news is not loaded again');
  await fresh.click();
  await page.waitForURL((url) => !url.search.includes('show'));
  await page.waitForFunction((n) => document.querySelectorAll('main [data-story]').length <= n, 24);
  assert.ok((await shown.count()) <= 24, 'never one long list');
  await axe('quick');

  // The complete text opens in the same place. The story itself stays where it is.
  const story = page.locator('#World .card').nth(1);
  const button = story.locator('.here');
  await button.scrollIntoViewIfNeeded();
  const top = async () => (await story.boundingBox()).y;
  const before = await top();
  await button.focus();
  await page.keyboard.press('Enter');
  await story.locator('.what').first().waitFor();
  assert.equal(await button.getAttribute('aria-expanded'), 'true');
  assert.ok(Math.abs((await top()) - before) < 1, 'the page does not jump');
  await page.locator('#World .here').nth(2).click();
  assert.equal(await page.locator('.card.open').count(), 1, 'only one story is open');
  await page.locator('.card.open .here').click();
  assert.equal(await page.locator('.card.open').count(), 0);

  // Save from Quick and Full view. The menu counts, and a short message appears.
  const mark = page.locator('#World brief-save button').first();
  const saved = await page.locator('#World [data-story]').first().getAttribute('data-story');
  await mark.click();
  await page.locator('.toast').getByText('Saved', { exact: true }).waitFor();
  assert.equal(await mark.getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Full', exact: true }).click();
  await page.waitForSelector('.band');
  const same = page.locator('.card', { has: page.locator(`[data-story="${saved}"]`) });
  assert.equal(await same.locator('brief-save button').getAttribute('aria-pressed'), 'true');
  await page.locator('#Pakistan brief-save button').first().click();
  // At the end of the page nothing lies half under the menu or the message.
  await page.waitForFunction(() => !document.querySelector('.toast span'));
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await axe('full');
  await page
    .locator(width < 700 ? '.phone' : '.sections')
    .getByText('Saved (2)')
    .click();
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
  const expected = home.stories.filter(
    (s) => s.category === 'pakistan' && Date.now() - Date.parse(s.created_at) < 12.4 * 3600000,
  ).length;
  assert.equal(parseInt(await fresh.textContent()), expected);
  await fresh.click();
  await page.waitForURL(/show=new/);
  await page.waitForFunction(
    (n) => document.querySelectorAll('.results .headline').length === n,
    Math.min(20, expected),
  );
  assert.equal((await fresh.textContent()).trim(), 'Show all 30');

  await page.goto(origin + '/archive?lang=en');
  await page
    .getByText(
      'Every sent email is kept here automatically. None has been sent from this database yet.',
    )
    .waitFor();
  await axe('archive');

  // Paper always gets the full text of all stories, also from Quick view.
  await page.evaluate(() => localStorage.setItem('brief:view', '"quick"'));
  await page.goto(origin + '/?lang=en');
  await page.waitForSelector('brief-quick-view');
  await page.emulateMedia({ media: 'print' });
  await page.waitForSelector('.band');
  assert.equal(await page.locator('main .card').count(), 60);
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
