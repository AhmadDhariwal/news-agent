// The rules of the new design. `faults` runs inside the page and returns every rule that is broken.

/** Rows without a hole, texts without a gap or a cut, and nothing outside of its place. */
export function faults() {
  const found = [];
  const box = (element) => element.getBoundingClientRect();
  const visible = (element) => element.getClientRects().length > 0;
  const all = (query, inside = document) => [...inside.querySelectorAll(query)].filter(visible);
  const near = (a, b, room = 1.5) => Math.abs(a - b) <= room;
  const name = (element) =>
    element.closest('section[id]')?.id || element.querySelector('.headline')?.textContent || 'page';

  // Every row is full: equal stories from one edge to the other, all starting at the same height.
  for (const line of all('.line')) {
    const count = Number(/columns-(\d)/.exec(line.className)[1]);
    const cards = [...line.children].map(box);
    const [first, last] = [cards[0], cards.at(-1)].sort((a, b) => a.left - b.left);
    if (cards.length !== count) found.push(`${name(line)}: ${cards.length} of ${count} in a row`);
    if (!near(first.left, box(line).left) || !near(last.right, box(line).right))
      found.push(`${name(line)}: a hole in a row`);
    if (cards.some((card) => !near(card.top, cards[0].top) || !near(card.width, cards[0].width)))
      found.push(`${name(line)}: unequal stories in a row`);
    // Beside a picture there is always another picture, or the headline on a box of the same shape.
    if (!line.classList.contains('plain')) {
      const shapes = [...line.children].map((card) => card.querySelector('brief-picture, .box'));
      if (shapes.some((shape) => !shape)) found.push(`${name(line)}: no picture and no box`);
    }
  }
  // The tint covers the window. The content is fluid, centred, up to 2200 px wide, with equal edges.
  const wide = document.documentElement.clientWidth;
  const side = Math.min(64, Math.max(16, wide * 0.03));
  const innerEdges = [];
  for (const wrap of all('header .wrap, main .wrap, footer .wrap')) {
    const r = box(wrap);
    const style = getComputedStyle(wrap);
    const padL = parseFloat(style.paddingLeft);
    const padR = parseFloat(style.paddingRight);
    // Phone Quick view puts side padding on each section so the thick divider touches both edges.
    if (padL === 0 && wrap.querySelector(':scope > section')) {
      for (const sec of all(':scope > section', wrap)) {
        const sr = box(sec);
        const ss = getComputedStyle(sec);
        innerEdges.push([
          sr.left + parseFloat(ss.paddingLeft),
          sr.right - parseFloat(ss.paddingRight),
        ]);
      }
      continue;
    }
    const left = r.left + padL;
    const right = r.right - padR;
    const content = right - left;
    if (content > 2200.5 || !near(left, wide - right, 2))
      found.push('content not centred or too wide');
    innerEdges.push([left, right]);
  }
  if (innerEdges.length) {
    const [refL, refR] = innerEdges[0];
    for (const [l, r] of innerEdges) {
      if (!near(l, refL, 2) || !near(r, refR, 2))
        found.push(
          `unequal page edges (${Math.round(l)}..${Math.round(r)} vs ${Math.round(refL)}..${Math.round(refR)})`,
        );
    }
    const contentWidth = refR - refL;
    if (wide >= 1024 && wide <= 1920 && contentWidth < wide * 0.9 - 1)
      found.push(`content ${Math.round(contentWidth)} px is under 90% of ${wide} px`);
    const expectedSide = Math.max(side, (wide - 2200) / 2);
    if (!near(refL, expectedSide, 3))
      found.push(
        `content starts at ${Math.round(refL)} px instead of ${Math.round(expectedSide)} px`,
      );
  }
  for (const band of all('.band'))
    if (!near(box(band).left, 0) || !near(box(band).right, wide))
      found.push(`${name(band)}: the band is not as wide as the window`);
  // On Today Full view, the lead headline must be visible without scrolling (desktop/tablet heights).
  const leadHeadline = all('.lead .headline')[0];
  if (leadHeadline && innerHeight >= 700 && box(leadHeadline).bottom > innerHeight + 1)
    found.push(
      `lead headline ends below the fold (${Math.round(box(leadHeadline).bottom)} > ${innerHeight})`,
    );
  // Two small sections beside each other.
  for (const pair of all('.pair')) {
    const [a, b] = [...pair.children].map(box);
    if (wide >= 1100 && (!near(a.top, b.top) || !near(a.width, b.width)))
      found.push('two sections are not side by side');
  }
  // The large story of Pakistan and the stories beside it end together.
  for (const top of all('.top')) {
    const [large, beside] = [...top.children].map(box);
    if (near(large.top, beside.top) && Math.abs(large.bottom - beside.bottom) > 110)
      found.push(`hole of ${Math.round(large.bottom - beside.bottom)} px beside the large story`);
  }
  // Picture beside text: both start together, and the picture does not end far above the text.
  for (const lead of all('brief-lead .card')) {
    const picture = lead.querySelector('.side brief-picture, .side .box');
    const words = lead.querySelector('.words');
    if (!picture || box(picture).bottom <= box(words).top) continue;
    if (box(words).height > box(picture).height * 1.35)
      found.push(`${name(lead)}: the picture is much shorter than the text`);
    if (box(picture).height > box(picture).width * 1.3)
      found.push(`${name(lead)}: the picture is a narrow tower`);
  }
  // Time, "Read here" and the bookmark stay on one tidy line.
  for (const meta of all('brief-meta')) {
    const here = meta.querySelector('.here');
    const save = meta.querySelector('brief-save');
    const small = meta.querySelector('small');
    if (here && save) {
      const hr = box(here);
      const sr = box(save);
      if (Math.abs((hr.top + hr.bottom) / 2 - (sr.top + sr.bottom) / 2) > 8)
        found.push('Read here and bookmark are not on one line');
    }
    if (small && save) {
      const sm = box(small);
      const sr = box(save);
      const visibleText = [...small.querySelectorAll(':scope > *')]
        .filter((el) => getComputedStyle(el).display !== 'none')
        .map((el) => el.textContent)
        .join('')
        .trim();
      const plainTime =
        visibleText &&
        !/from |از |only|صرف|\(|Video|ویڈیو/.test(visibleText) &&
        !visibleText.includes(', ') &&
        !visibleText.includes('، ');
      const maxLine = document.documentElement.lang === 'ur' ? 48 : 28;
      if (plainTime && sm.height > maxLine)
        found.push(`time wrapped onto two lines (${Math.round(sm.height)} px): ${visibleText}`);
      if (plainTime && Math.abs((sm.top + sm.bottom) / 2 - (sr.top + sr.bottom) / 2) > 10)
        found.push(`time and bookmark not aligned: ${visibleText}`);
    }
  }

  // Every story: a headline, no empty paragraph, a whole last sentence, and only once on Today.
  // Publisher cards (data-card) are checked the same way, each with its own id.
  const ids = new Set();
  const cardIds = new Set();
  for (const card of all('main .card')) {
    const link = card.querySelector('.headline');
    if (!link?.textContent.trim()) found.push('a story without a headline');
    const cardId = card.dataset.card;
    const id = cardId ? `card ${cardId}` : link?.dataset.story;
    if (cardId) {
      if (cardIds.has(cardId)) found.push(`card ${cardId} is there twice`);
      cardIds.add(cardId);
    } else {
      if (ids.has(id)) found.push(`story ${id} is there twice`);
      ids.add(id);
    }
    for (const text of all('.what, .why', card)) {
      const words = text.textContent.trim();
      if (!/[.!?۔؟"”’)]$/.test(words)) found.push(`story ${id}: cut text "${words.slice(-25)}"`);
      if (/(…|\.\.\.)$/.test(words)) found.push(`story ${id}: text ends with dots`);
      if (
        text.scrollHeight > text.clientHeight + 2 &&
        getComputedStyle(text).overflowY !== 'visible'
      )
        found.push(`story ${id}: a line limit cuts the text`);
    }
    // Text never lies on a picture.
    for (const picture of all('img', card))
      for (const text of all('.headline, .what, .also, small', card)) {
        const range = document.createRange();
        range.selectNodeContents(text);
        const p = box(picture);
        for (const line of range.getClientRects())
          if (
            Math.min(line.right, p.right) - Math.max(line.left, p.left) > 1 &&
            Math.min(line.bottom, p.bottom) - Math.max(line.top, p.top) > 6
          )
            found.push(`story ${id}: text on the picture`);
      }
  }
  if (document.documentElement.scrollWidth > innerWidth) found.push('horizontal scroll');
  return [...new Set(found)];
}

/** Letters are at least 15 px (13 px in the phone bar), and buttons at least 44 px for a finger. */
export function sizes() {
  const found = [];
  const shown = (element) => element.getClientRects().length > 0;
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const parent = words.currentNode.parentElement;
    if (!words.currentNode.textContent.trim() || !shown(parent)) continue;
    const size = parseFloat(getComputedStyle(parent).fontSize);
    const least = parent.closest('.phone') ? 13 : 15;
    if (size < least - 0.01 && !parent.closest('option, .unseen, script, style'))
      found.push(`${size} px: ${words.currentNode.textContent.trim().slice(0, 30)}`);
  }
  // The same scale: Urdu headlines are at least 16 px, with 2 lines of room for each line.
  for (const line of document.querySelectorAll('.headline[lang=ur], .also')) {
    if (!shown(line) || line.closest('[lang]').lang !== 'ur') continue;
    const { fontSize, lineHeight } = getComputedStyle(line);
    if (parseFloat(fontSize) < 16) found.push('Urdu headline of ' + fontSize);
    if (parseFloat(lineHeight) / parseFloat(fontSize) < 1.79) found.push('Urdu lines too close');
  }
  for (const target of document.querySelectorAll('button, select, input, nav a, .pill, .all')) {
    const { width, height } = target.getBoundingClientRect();
    if (!shown(target) || !width || target.matches('.skip')) continue;
    if (height < 43.5) found.push(`only ${height} px high: ${target.textContent.trim()}`);
  }
  return [...new Set(found)];
}
