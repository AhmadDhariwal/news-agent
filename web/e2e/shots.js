// Full-page pictures of Today in both demos: Full and Quick, 4 widths, 3 language choices.
// Only a part of them: SHOTS="real-full-1440" node e2e/run.js shots.js
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { settle, visitedBefore } from './help.js';

const demos = { tidy: process.env.ORIGIN, real: process.env.REAL_ORIGIN };
const widths = [390, 768, 1280, 1536, 1920, 2560];
const jobs = Object.keys(demos)
  .flatMap((demo) =>
    ['full', 'quick'].flatMap((view) => widths.map((width) => ({ demo, view, width }))),
  )
  .filter((job) => `${job.demo}-${job.view}-${job.width}`.includes(process.env.SHOTS ?? ''));
const names = [];
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });

async function take({ demo, view, width }) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 844 : 1000 },
    colorScheme: 'light',
  });
  await page.addInitScript(visitedBefore, { hours: 12.4, quick: view === 'quick' });
  for (const lang of ['both', 'en', 'ur']) {
    await page.goto(`${demos[demo]}/?lang=${lang}`);
    await page.waitForSelector('.headline');
    // In a picture of the whole page, the menu of the phone would stand in the middle of the news.
    await page.addStyleTag({ content: 'brief-phone-bar, .phone { position: static !important }' });
    await settle(page);
    const name = `${demo}-${view}-${width}-${lang}.png`;
    await page.screenshot({ path: 'shots/full/' + name, fullPage: true });
    names.push(name);
  }
  await page.close();
}
try {
  const waiting = [...jobs];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (waiting.length) await take(waiting.shift());
    }),
  );
} finally {
  await browser.close();
}
if (!process.env.SHOTS)
  writeFileSync(
    'shots/full/index.html',
    '<!doctype html><meta charset=utf-8><title>The Daily Brief: full pages</title><style>body{font:16px system-ui;margin:3%;background:#f6f8f7}section{display:flex;gap:16px;align-items:start}a{flex:1;color:#0b5d43}img{width:100%;border:1px solid #d8dfdb}</style>' +
      ['real', 'tidy']
        .flatMap((demo) =>
          ['full', 'quick'].flatMap((view) =>
            widths.map(
              (width) =>
                `<h2>${demo} demo, ${view}, ${width} px</h2><section>` +
                ['both', 'en', 'ur']
                  .map((lang) => `${demo}-${view}-${width}-${lang}.png`)
                  .map((src) => `<a href="${src}">${src}<img loading="lazy" src="${src}"></a>`)
                  .join('') +
                '</section>',
            ),
          ),
        )
        .join(''),
  );
console.log(names.length, 'full pages');
