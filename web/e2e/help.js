/** Runs in the page before the app starts: the reader was here some hours ago. */
export function visitedBefore({ hours, quick = false }) {
  if (localStorage.getItem('brief:last')) return;
  localStorage.setItem('brief:last', String(Date.now() - hours * 3600000));
  localStorage.setItem('brief:view', JSON.stringify(quick ? 'quick' : 'full'));
}

/** Waits for fonts and every picture, also those far down the page. */
export async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const image of document.images) image.loading = 'eager';
    await Promise.all(
      [...document.images].map(
        (image) =>
          image.complete ||
          new Promise((done) => {
            image.addEventListener('load', done, { once: true });
            image.addEventListener('error', done, { once: true });
          }),
      ),
    );
    // Two frames: a failed picture is removed, then the rows are arranged again.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await new Promise((done) => setTimeout(done, 60));
  });
}

/** Chooses the language. On a phone the buttons are in the settings. */
export async function choose(page, lang) {
  const button = page.locator(`[data-lang=${lang}]`).locator('visible=true').first();
  const hidden = !(await button.count());
  if (hidden) await page.locator('button.settings').click();
  await button.click();
  await page.waitForSelector(`[data-lang=${lang}][aria-pressed=true]`, { state: 'attached' });
  if (hidden) await page.locator('button.settings').click();
}

/** Light or dark, in the settings. */
export async function theme(page, name) {
  await page.locator('button.settings').click();
  await page.locator('.drawer select').first().selectOption(name);
  await page.waitForSelector(`[data-theme=${name}]`);
  await page.locator('button.settings').click();
}
