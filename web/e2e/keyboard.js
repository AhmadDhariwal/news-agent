// Everything works without a mouse, and the focus is always visible and never lost.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { visitedBefore } from './help.js';

const origin = process.env.ORIGIN;
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });

/** The name of the focused element, and if the reader can see where it is. */
const focused = (page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    const { top, bottom } = element.getBoundingClientRect();
    return {
      name: (element.getAttribute('aria-label') ?? element.textContent).replace(/\s+/g, ' ').trim(),
      tag: element.tagName,
      onScreen: bottom > 0 && top < innerHeight,
      outline: getComputedStyle(element).outlineStyle,
    };
  });
async function tabTo(page, name, most = 60) {
  for (let i = 0; i < most; i++) {
    await page.keyboard.press('Tab');
    const now = await focused(page);
    assert.ok(now.outline !== 'none', `no focus ring on "${now.name}"`);
    assert.ok(now.onScreen, `focus outside of the screen: "${now.name}"`);
    if (typeof name === 'string' ? now.name === name : name.test(now.name)) return now;
  }
  throw Error('not reached with Tab: ' + name);
}
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.addInitScript(visitedBefore, { hours: 6 });
    await page.goto(origin + '/?lang=both');
    await page.waitForSelector('.lead .headline');

    // The first Tab offers a way past the menus.
    assert.equal((await tabTo(page, 'Skip to the news', 1)).tag, 'BUTTON');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'MAIN');

    // Settings open with Enter, close with Escape, and the focus comes back to the button.
    await page.evaluate(() => document.activeElement.blur());
    await page.locator('button.settings').focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('.drawer');
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement.closest('.drawer, .sections')));
    await page.keyboard.press('Escape');
    await page.waitForSelector('.drawer', { state: 'detached' });
    assert.equal((await focused(page)).name, 'Language and settings');

    // Quick, then a story: headline, "Read here" and the bookmark, in this order.
    await tabTo(page, 'Quick');
    await page.keyboard.press('Space');
    await page.waitForSelector('brief-quick-view');
    await page.locator('#World [data-story]').first().focus();
    const headline = (await focused(page)).name;
    assert.equal((await tabTo(page, 'Read here', 1)).tag, 'BUTTON');
    await page.keyboard.press('Enter');
    assert.equal((await focused(page)).name, 'Close', 'the focus stays on the button');
    assert.equal((await tabTo(page, 'Save: ' + headline, 1)).tag, 'BUTTON');
    await page.keyboard.press('Enter');
    await page.locator('.toast[role=status]').getByText('Saved', { exact: true }).waitFor();

    // On a phone the list of the sections opens and closes in the same way.
    if (width < 700) {
      await page.locator('.phone button').focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('nav.list');
      await page.keyboard.press('Escape');
      await page.waitForSelector('nav.list', { state: 'detached' });
      assert.equal((await focused(page)).name, 'Sections');
    }
    // A headline opens with Enter, also after J, and the page has one main heading.
    await page.keyboard.press('j');
    await page.keyboard.press('Enter');
    await page.waitForSelector('article h1');
    assert.equal(await page.locator('h1').count(), 1);
    // Headings never skip a level.
    const levels = await page.evaluate(() =>
      [...document.querySelectorAll('h1, h2, h3, h4')].map((h) => Number(h.tagName[1])),
    );
    levels.reduce((before, level) => {
      assert.ok(level <= before + 1, 'headings ' + levels);
      return level;
    });
    await page.close();
    console.log(width, 'keyboard passed');
  }
} finally {
  await browser.close();
}
