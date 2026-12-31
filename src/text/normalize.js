// Text, URL and date cleaning. Pure functions, also injected into n8n Code nodes.

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  pound: '£',
  euro: '€',
  copy: '©',
  reg: '®',
  trade: '™',
  eacute: 'é',
  middot: '·',
  bull: '•',
  zwnj: '\u200c',
};

const TRACKING_PARAMS =
  /^(utm_.*|at_.*|fbclid|gclid|dclid|mc_cid|mc_eid|igshid|ref|ref_src|cmpid|ncid|traffic_source)$/i;

/** @param {string} text */
export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] !== '#') return NAMED_ENTITIES[code.toLowerCase()] ?? match;
    const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    const valid = point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff);
    return valid ? String.fromCodePoint(point) : '';
  });
}

/**
 * Turns feed HTML into one line of plain text. Entities are decoded twice
 * because some feeds escape their HTML, which hides tags in the first pass.
 * @param {unknown} html
 */
export function htmlToText(html) {
  let text = String(html ?? '');
  for (let pass = 0; pass < 2; pass += 1) {
    text = text
      .replace(/<!\[CDATA\[|\]\]>/g, '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<\/?[a-z][^>]*>/gi, ' ');
    text = decodeEntities(text);
  }
  return text.replace(/[\u0000-\u001f\u007f\ufeff\s]+/g, ' ').trim();
}

/**
 * Cuts text without splitting a character, at a word boundary when one is near.
 * @param {string} text
 * @param {number} max
 */
export function truncate(text, max) {
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  const cut = chars.slice(0, max - 1).join('');
  const space = cut.lastIndexOf(' ');
  return `${(space > cut.length * 0.7 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * Returns a safe http(s) URL, or null.
 * @param {unknown} value
 */
export function safeUrl(value) {
  try {
    const url = new URL(String(value ?? '').trim());
    const web = url.protocol === 'http:' || url.protocol === 'https:';
    return web && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Builds the key used to recognise the same page. It is never shown as a link.
 * @param {unknown} value
 */
export function canonicalizeUrl(value) {
  const safe = safeUrl(value);
  if (!safe) return null;
  const url = new URL(safe);
  const params = [...url.searchParams]
    .filter(([key]) => !TRACKING_PARAMS.test(key))
    .sort(([a], [b]) => {
      if (a < b) return -1;
      if (a > b) return 1;
      return 0;
    });
  const host = url.host.toLowerCase().replace(/^www\./, '');
  const query = new URLSearchParams(params).toString();
  return `https://${host}${url.pathname.replace(/\/+$/, '')}${query ? `?${query}` : ''}`;
}

/**
 * Reads a feed date. Missing dates count as "now"; so do dates in the future,
 * which would otherwise keep a story at the top of the ranking.
 * @param {unknown} value
 * @param {number} nowMs
 * @returns {number} Milliseconds since the epoch.
 */
export function parseFeedDate(value, nowMs) {
  const time = Date.parse(String(value ?? '').trim());
  return Number.isNaN(time) || time > nowMs ? nowMs : time;
}

/**
 * Makes titles comparable. Arabic keyboard letters become their Urdu forms.
 * @param {string} title
 */
export function normalizeTitle(title) {
  return title
    .normalize('NFKC')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[\u064a\u0649]/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/[\u0647\u06c0]/g, '\u06c1')
    .replace(/\u200c/g, ' ')
    .replace(/['’`]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
