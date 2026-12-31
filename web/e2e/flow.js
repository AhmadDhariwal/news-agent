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
    // The email is complete at every width. Two of its 30 stories are about the same event, so
    // Today shows one of them. The page of the edition shows all 30.
    const all = page.locator('main [data-story]');
    assert.equal(await all.count(), 29);
    // The settings open below the header, without a second menu of the sections.
    await page.locator('button.settings').click();
    await page.waitForSelector('.drawer');
    assert.equal(await page.locator('.drawer nav').count(), 0);
    await page.locator('.drawer').getByText('When does this change?').waitFor();
    await page.keyboard.press('Escape');
    await page.waitForSelector('.drawer', { state: 'detached' });
    // Quick: at most 6 stories in Pakistan and World and 3 in the others, on a phone 3 in each.
    await page.getByRole('button', { name: 'Quick', exact: true }).click();
    await page.waitForSelector('brief-quick-view');
    for (const [id, most] of [
      ['Pakistan', width < 700 ? 3 : 6],
      ['World', width < 700 ? 3 : 6],
      ['Business', 3],
    ])
      assert.equal(await page.locator(`#${id} .card:not([data-card])`).count(), most, id);
    await page.locator('brief-quick-view .here').first().click();
    await page.locator('brief-quick-view .card.open .what').first().waitFor();
    await page.getByRole('button', { name: 'Full', exact: true }).click();
    await page.waitForSelector('.band');
    if (width < 700) {
      // The bar at the bottom opens the list of the sections.
      await page.locator('.phone button').click();
      await page.locator('nav.list').getByText('World').waitFor();
      await page.locator('.phone button').click();
    }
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
    await page.locator('.day a').first().click();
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
