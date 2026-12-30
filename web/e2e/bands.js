// The columns of every band on Today and of the section pages, in both demos, languages and views.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { settle, visitedBefore } from './help.js';

const demos = { tidy: process.env.ORIGIN, real: process.env.REAL_ORIGIN };
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
let bands = 0;

/** Runs in the page. Returns every broken rule. */
function check({ quick, today }) {
  const problems = [];
  const expected = innerWidth >= 1280 ? 3 : innerWidth >= 760 ? 2 : 1;
  let count = 0;
  for (const list of document.querySelectorAll('.cells')) {
    count++;
    const name = list.closest('.band')?.id ?? 'list ' + count;
    const cells = [...list.children]
      .filter((cell) => cell.offsetParent !== null)
      .map((cell) => cell.getBoundingClientRect());
    const columns = new Map();
    for (const cell of cells) {
      const key = Math.round(cell.left);
      columns.set(key, [...(columns.get(key) ?? []), cell]);
    }
    const most = Math.min(quick ? Math.min(2, expected) : expected, cells.length);
    if (columns.size !== most) problems.push(`${name}: ${columns.size} columns, not ${most}`);
    const width = list.getBoundingClientRect().width;
    const ends = [...columns.values()].map((column) => {
      column.sort((a, b) => a.top - b.top);
      for (let i = 1; i < column.length; i++)
        if (Math.abs(column[i].top - column[i - 1].bottom) > 1.5)
          problems.push(`${name}: gap or overlap inside a column`);
      return { end: column.at(-1).bottom, last: column.at(-1).height };
    });
    const longest = ends.reduce((a, b) => (b.end > a.end ? b : a));
    const shortest = Math.min(...ends.map((column) => column.end));
    if (longest.end - shortest > longest.last + 1)
      problems.push(`${name}: a column is shorter by more than one story`);
    if (cells.length === 1 && cells[0].width < width - 1) problems.push(`${name}: not full width`);
  }
  // A large story uses the full width, with the picture beside the text from 760 px.
  for (const large of document.querySelectorAll('.large')) {
    const name = large.closest('.band')?.id;
    const picture = large.querySelector('img')?.getBoundingClientRect();
    const copy = large.querySelector('.copy').getBoundingClientRect();
    if (
      picture &&
      innerWidth >= 760 &&
      (picture.bottom < copy.bottom - 1 || picture.top > copy.top + 1)
    )
      problems.push(`${name}: the picture is lower than the text`);
    if (picture && innerWidth >= 760 && picture.left < copy.right && copy.left < picture.right)
      problems.push(`${name}: picture not beside the text`);
  }
  if (today && !quick)
    for (const band of document.querySelectorAll('.band')) {
      const main = ['Pakistan', 'World'].includes(band.id);
      const shown = band.querySelectorAll('.card').length;
      if (shown > (main ? 10 : 4)) problems.push(`${band.id}: ${shown} stories`);
      if (!!band.querySelector('.large') !== (main || shown === 1))
        problems.push(`${band.id}: wrong large story`);
      if (!band.querySelector('.all a')) problems.push(`${band.id}: no link to all`);
    }
  if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal scroll');
  return { problems, count };
}

async function run({ demo, width, quick, broken }) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  await page.addInitScript(visitedBefore, { hours: 6, quick });
  if (broken) await page.route('**/api/pictures/**', (route) => route.abort());
  // Today at every width. The other pages use the same list, so one width for each number of columns is enough.
  const others = ['/pakistan', '/world', '/category/business'];
  const paths = broken
    ? ['/']
    : ['/', '/?show=new', ...([360, 768, 1280].includes(width) ? others : [])];
  for (const path of paths) {
    await page.goto(demos[demo] + path + (path.includes('?') ? '&' : '?') + 'lang=both');
    for (const lang of ['both', 'en', 'ur']) {
      await page.locator(`[data-lang=${lang}]`).click();
      await page.waitForSelector(`[data-lang=${lang}][aria-pressed=true]`);
      await page.waitForSelector('.headline');
      await settle(page);
      const result = await page.evaluate(check, { quick, today: !others.includes(path) });
      const label = [demo, width, quick ? 'quick' : 'full', path, lang].join(' ');
      assert.deepEqual(result.problems, [], label);
      bands += result.count;
    }
  }
  await page.close();
}
try {
  const jobs = Object.keys(demos).flatMap((demo) =>
    [360, 768, 1280, 1440, 1920].flatMap((width) => [
      { demo, width, quick: false },
      { demo, width, quick: true },
      ...(demo === 'real' ? [{ demo, width, quick: false, broken: true }] : []),
    ]),
  );
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (jobs.length) await run(jobs.shift());
    }),
  );
  console.log(bands, 'column blocks are even');
} finally {
  await browser.close();
}
