import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const origin = process.env.ORIGIN || 'http://localhost:4200';
if (!(await (await fetch(origin + '/api/home')).json()).demo) throw Error('Demo data required');
mkdirSync('shots', { recursive: true });

function countPdfPages(path) {
  const raw = readFileSync(path, 'latin1');
  const matches = raw.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
try {
  // 1. Story PDF (story 51)
  const storyPage = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await storyPage.goto(origin + '/story/51?lang=both');
  await storyPage.waitForSelector('article h1');
  await storyPage.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  });
  await storyPage.emulateMedia({ media: 'print' });
  const storyPrintCheck = await storyPage.evaluate(() => {
    const en = document.querySelector('article h1 [lang=en]')?.getBoundingClientRect();
    const ur = document.querySelector('article h1 [lang=ur]')?.getBoundingClientRect();
    const fig = document.querySelector('article figure img')?.getBoundingClientRect();
    const intro = document.querySelector('article .intro')?.getBoundingClientRect();
    return {
      sideBySide: Boolean(en && ur && en.right <= ur.left + 4),
      picBesideText: Boolean(
        fig && intro && fig.width <= 190 && Math.abs(fig.top - intro.top) < 30,
      ),
    };
  });
  assert.equal(storyPrintCheck.sideBySide, true, 'Story PDF EN and UR side by side');
  assert.equal(storyPrintCheck.picBesideText, true, 'Story PDF small picture beside text');
  await storyPage.pdf({
    path: 'shots/story-51.pdf',
    preferCSSPageSize: true,
    printBackground: false,
  });
  const storyPages = countPdfPages('shots/story-51.pdf');
  console.log('story-51.pdf pages:', storyPages);
  assert.ok(storyPages >= 1 && storyPages <= 3, `Expected 1-3 story pages, got ${storyPages}`);
  await storyPage.close();

  // 2. 30-story Edition PDF (edition 6)
  const edPage = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await edPage.goto(origin + '/edition/6?lang=both');
  await edPage.waitForSelector('.results .card');
  await edPage.evaluate(async () => {
    await document.fonts.ready;
    // Trigger eager decode of all images so lazy images appear in PDF.
    for (const img of document.images) {
      img.loading = 'eager';
    }
    await Promise.all(
      [...document.images].map(
        (img) =>
          img.complete ||
          new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          }),
      ),
    );
  });
  await edPage.emulateMedia({ media: 'print' });
  const edCheck = await edPage.evaluate(() => {
    const title = document.querySelector('h1')?.textContent?.trim() ?? '';
    const cards = [...document.querySelectorAll('.results .card')];
    const bilingual = cards.filter(
      (c) => c.querySelector('.titles [lang=en]') && c.querySelector('.titles [lang=ur]'),
    );
    const sideBySide = bilingual.every((c) => {
      const en = c.querySelector('.titles [lang=en]').getBoundingClientRect();
      const ur = c.querySelector('.titles [lang=ur]').getBoundingClientRect();
      return en.right <= ur.left + 4;
    });
    const withPic = cards.filter(
      (c) => c.querySelector('img') && c.querySelector('img').naturalWidth > 0,
    );
    const smallPics = withPic.every((c) => {
      const img = c.querySelector('img').getBoundingClientRect();
      const copy = c.querySelector('.copy').getBoundingClientRect();
      return img.width <= 150 && Math.abs(img.top - copy.top) < 30;
    });
    const headerHidden = getComputedStyle(document.querySelector('header')).display === 'none';
    return { title, count: cards.length, sideBySide, smallPics, headerHidden };
  });
  assert.ok(edCheck.title && edCheck.title !== 'Edition', `Edition title was "${edCheck.title}"`);
  assert.equal(edCheck.count, 30, 'Edition 6 has 30 stories');
  assert.equal(edCheck.sideBySide, true, 'Edition PDF EN and UR side by side');
  assert.equal(edCheck.smallPics, true, 'Edition PDF small pictures beside text');
  assert.equal(edCheck.headerHidden, true, 'Print hides header');
  await edPage.pdf({
    path: 'shots/edition-6.pdf',
    preferCSSPageSize: true,
    printBackground: false,
  });
  const edPages = countPdfPages('shots/edition-6.pdf');
  console.log('edition-6.pdf pages:', edPages, 'title:', edCheck.title);
  assert.ok(edPages >= 10 && edPages <= 12, `Expected 10-12 edition pages, got ${edPages}`);
  await edPage.close();

  // 3. Today screenshots at 360 and 1440 px + Urdu edge checks (lead at 1440px, Archive at 360px)
  for (const width of [360, 1440]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 360 ? 844 : 1050 },
      colorScheme: 'light',
    });
    await p.goto(origin + '/?lang=both');
    await p.waitForSelector('.lead .headline');
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter((i) => i.offsetParent !== null && i.getBoundingClientRect().top < innerHeight)
          .map((i) => i.decode().catch(() => {})),
      );
    });
    await p.screenshot({ path: `shots/today-30-${width}.png` });
    if (width === 1440) {
      await p.locator('.lead.card').screenshot({ path: 'shots/lead-1440-both.png' });
    }
    await p.close();
  }

  // Archive title at 360 px in Urdu and Both modes
  const arch = await browser.newPage({
    viewport: { width: 360, height: 844 },
    colorScheme: 'light',
  });
  for (const lang of ['ur', 'both']) {
    await arch.goto(`${origin}/archive?lang=${lang}`);
    await arch.waitForSelector('h1');
    await arch.evaluate(() => document.fonts.ready);
    assert.equal(
      await arch.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    await arch.screenshot({ path: `shots/archive-360-${lang}.png` });
  }
  await arch.close();
  console.log('PDFs and screenshots passed');
} finally {
  await browser.close();
}
