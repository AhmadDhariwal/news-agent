import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo) throw Error('Demo data required');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
try {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const issues = [];
    page.on('pageerror', (e) => issues.push(e.message));
    await page.goto(origin + '/?lang=both');
    await page.waitForSelector('.lead .headline');
    assert.equal(await page.title(), 'Today — The Daily Brief');
    // Phone shows first 4 per section and expands with "Show all N"; tablet/desktop show all.
    if (width < 760) {
      assert.equal(await page.locator('#Pakistan .card:visible').count(), 4);
      const showAll = page.locator('#Pakistan .more');
      assert.equal((await showAll.textContent()).trim(), 'Show 5 more');
      await showAll.click();
      await showAll.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('#Pakistan .card:visible').count(), 9);
    } else {
      assert.equal(await page.locator('#Pakistan .card:visible').count(), 9);
      assert.equal(await page.locator('#Pakistan .more').isVisible(), false);
    }
    // Desktop "More" opens only settings (no duplicate section nav links).
    if (width >= 1100) {
      await page.locator('.sections button').click();
      await page.waitForSelector('.drawer');
      assert.equal(await page.locator('.drawer nav').isVisible(), false);
      assert.equal(await page.locator('.drawer .controls').isVisible(), true);
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Quick', exact: true }).click();
    await page.waitForSelector('brief-quick');
    assert.equal(await page.locator('brief-quick').count(), 30);
    await page.locator('brief-quick .open').first().click();
    await page.locator('brief-quick .summary p').first().waitFor();
    await page.getByRole('button', { name: 'Full', exact: true }).click();
    await page.waitForSelector('.band');
    await page.keyboard.press('j');
    await page.keyboard.press('Enter');
    await page.waitForSelector('article h1');
    assert.match(await page.title(), /Nahrabad.*The Daily Brief/);
    assert.equal((await page.locator('.back').textContent()).trim(), '← Today');
    await page.keyboard.press('s');
    await page.waitForSelector('.next');
    await page.locator('.next').click();
    await page.waitForURL('**/story/52*');
    // Country dropdown & contextual Back from World page.
    await page.goto(origin + '/world?lang=both');
    await page.waitForSelector('.results .headline');
    assert.equal(await page.title(), 'World — The Daily Brief');
    const countrySelect = page.locator('label:has-text("Country") select');
    await countrySelect.waitFor();
    const countryOpts = await countrySelect.locator('option').allTextContents();
    assert.ok(countryOpts.includes('Sundara') && countryOpts.includes('Norland'));
    await countrySelect.selectOption('Sundara');
    await page.waitForURL(/country=Sundara/);
    await page.locator('.results .headline').first().click();
    await page.waitForSelector('article h1');
    assert.equal((await page.locator('.back').textContent()).trim(), '← World');
    await page.locator('.back').click();
    await page.waitForURL(/\/world\?.*country=Sundara/);
    // Older story without region/country/reading appears under "Other" on World and renders with no empty boxes.
    await page.goto(origin + '/world?region=other&lang=both');
    await page.waitForSelector('h2:has-text("Other")');
    await page.locator('.results .headline').first().click();
    await page.waitForSelector('article h1');
    assert.equal(await page.locator('article figure').count(), 0);
    // Missing story shows "This story was not found" without "Try again".
    await page.goto(origin + '/story/99999?lang=both');
    await page.getByText('This story was not found.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Try again' }).count(), 0);
    await page.goto(origin + '/?lang=both');
    await page.waitForSelector('.lead .headline');
    await page.keyboard.press('/');
    await page.waitForSelector('input[type=search]');
    await page.fill('input[type=search]', 'ٹرین');
    await page.waitForURL(/q=/);
    await page.waitForSelector('.results .headline');
    await page.goto(origin + '/saved?lang=both');
    await page.waitForSelector('.headline');
    await page.goto(origin + '/archive?lang=both');
    await page.locator('.archive a').first().click();
    await page.waitForURL('**/edition/6*');
    await page.waitForSelector('.results .headline');
    const editionHeading = (await page.locator('h1').textContent()).trim();
    assert.ok(editionHeading && editionHeading !== 'Edition', 'edition title is date/time');
    assert.equal(await page.locator('.results .card').count(), 30);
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
