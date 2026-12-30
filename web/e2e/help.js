/** Runs in the page before the app starts: the reader was here some hours ago. */
export function visitedBefore({ hours, quick = false }) {
  if (localStorage.getItem('brief:last')) return;
  localStorage.setItem('brief:last', String(Date.now() - hours * 3600000));
  localStorage.setItem('brief:quick', String(quick));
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
    // Two frames: a failed picture is removed, then the columns are arranged again.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await new Promise((done) => setTimeout(done, 60));
  });
}
