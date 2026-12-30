import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const origin = process.env.ORIGIN || 'http://localhost:4200';
const pages = {
  today: '',
  story: 'story/51',
  pakistan: 'pakistan',
  world: 'world',
  business: 'category/business',
  technology: 'category/technology',
  sport: 'category/sport',
  entertainment: 'category/entertainment',
  headlines: 'headlines',
  search: 'search?q=ٹرین',
  archive: 'archive',
  edition: 'edition/1',
  saved: 'saved',
};
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
const issues = new Set();
let count = 0;
try {
  const run = async (width) => {
    const context = await browser.newContext({
      viewport: { width, height: width === 360 ? 860 : width === 1440 ? 900 : 1080 },
      colorScheme: 'light',
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => issues.add(e.message.slice(0, 140)));
    assert.equal((await (await context.request.get(origin + '/api/home')).json()).demo, true);
    await page.goto(origin + '/story/51?lang=en');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    for (const lang of ['both', 'ur']) {
      for (const [name, path] of Object.entries(pages)) {
        const url = new URL('/' + path, origin);
        url.searchParams.set('lang', lang);
        await page.goto(url.href);
        await page
          .waitForSelector(
            name === 'story'
              ? 'article h1'
              : name === 'headlines'
                ? '.external'
                : name === 'archive'
                  ? '.day a'
                  : '.headline',
            { timeout: 12000 },
          )
          .catch(() => {
            throw Error(name + ' ' + width + ' ' + lang + ' missing content');
          });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            [...document.images]
              .filter((i) => i.offsetParent !== null && i.getBoundingClientRect().top < innerHeight)
              .map((i) => i.decode().catch(() => {})),
          );
        });
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
          issues.add(name + ' ' + width + ' ' + lang + ' overflow');
        const file = name + '-' + width + '-' + lang + '.png';
        await page.screenshot({ path: 'shots/' + file });
        count++;
        if (
          ((width === 1440 || width === 360) && lang === 'both') ||
          (width === 360 && lang === 'ur' && ['today', 'story', 'world'].includes(name))
        ) {
          const results = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze();
          for (const v of results.violations) issues.add(v.id + ' ' + v.nodes[0].target.join(' '));
        }
      }
      console.log(width, lang, count, [...issues]);
    }
    await context.close();
  };
  await Promise.all([360, 1440, 1920].map(run));
  const gallery = Object.keys(pages)
    .map(
      (name) =>
        '<h2>' +
        name +
        '</h2>' +
        ['both', 'ur']
          .map(
            (lang) =>
              '<h3>' +
              lang +
              '</h3><div>' +
              [360, 1440, 1920]
                .map((width) => {
                  const src = name + '-' + width + '-' + lang + '.png';
                  return (
                    '<a href="' +
                    src +
                    '">' +
                    width +
                    ' px<img loading="lazy" src="' +
                    src +
                    '"></a>'
                  );
                })
                .join('') +
              '</div>',
          )
          .join(''),
    )
    .join('');
  writeFileSync(
    'shots/index.html',
    '<!doctype html><meta charset=utf-8><title>Daily Brief review</title><style>body{font:16px system-ui;background:#f6f8f7;margin:4%}div{display:grid;grid-template-columns:1fr 3fr 4fr;gap:16px}img{width:100%;display:block;margin-top:8px}a{color:#0b5d43}h2,h3{text-transform:capitalize}</style><h1>The Daily Brief · Demo</h1>' +
      gallery,
  );
  assert.deepEqual([...issues], []);
} finally {
  await browser.close();
}
