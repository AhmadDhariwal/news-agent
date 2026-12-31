// Takes the main text out of an article page. The result is used in memory only.
import { decodeEntities, htmlToText } from '../text/normalize.js';

const NOISE_BLOCKS =
  /<(script|style|noscript|nav|header|footer|aside|form|figure|figcaption|button|select|iframe|svg|template)\b[\s\S]*?<\/\1\s*>/gi;
const NOISE_TEXT =
  /^(?:also read|read more|read also|related|more from|advertisement|sponsored|subscribe|sign up|follow us|share this|comments?\b|copyright|©|all rights reserved|join our|download (?:our|the) app|click here|مزید پڑھیں|یہ بھی پڑھیں|یہ بھی دیکھیں|مزید خبریں|متعلقہ خبریں|اشتہار|تبصرے)/i;
const BOT_CHECK =
  /cf-chl|cf_chl|challenge-platform|captcha-delivery|px-captcha|<title>\s*(?:just a moment|attention required|access denied|are you a robot|verify you are human)/i;
const PAYWALL =
  /(?:subscribe|sign in|log ?in|register) (?:now )?to (?:continue|keep) reading|this (?:article|content|story) is (?:only )?(?:for|available to) (?:paid |premium )?subscribers|"isAccessibleForFree"\s*:\s*(?:"?false"?)/i;
// What stands between the article and the boxes below it: the author, or cards of other stories
// with a picture and a link or title.
const OTHER_BOX =
  /(?:class|id)=["'][^"']*(?:related[-_]?(?:post|news|stor|article)|author|excerpt|recommend|newsletter|comment)/i;
const isOtherBox = (/** @type {string} */ between) =>
  OTHER_BOX.test(between) || (/<img\b/i.test(between) && /<\/a>|<h[1-6]\b/i.test(between));
const MIN_PARAGRAPH = 30;
const MIN_ARTICLE = 200;

/**
 * A page that asks for a login, a payment or a check is never used.
 * @param {string} html
 * @returns {'bot check' | 'paywall' | null}
 */
export function pageBarrier(html) {
  if (BOT_CHECK.test(html)) return 'bot check';
  return PAYWALL.test(html) ? 'paywall' : null;
}

/** @param {any} value @returns {any[]} All objects inside a JSON-LD block. */
function flatten(value) {
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (value === null || typeof value !== 'object') return [];
  return [value, ...flatten(value['@graph'])];
}

/** @param {string} html */
function structuredArticle(html) {
  let best = { text: '', author: '' };
  for (const [, json] of html.matchAll(
    /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi,
  )) {
    let data;
    try {
      data = JSON.parse(json.replace(/[\u0000-\u001f]+/g, ' '));
    } catch {
      continue;
    }
    for (const item of flatten(data)) {
      const text = typeof item.articleBody === 'string' ? htmlToText(item.articleBody) : '';
      const author = [item.author]
        .flat()
        .map((person) => (typeof person === 'string' ? person : (person?.name ?? '')))
        .filter((name) => typeof name === 'string')
        .join(', ');
      if (text.length > best.text.length) best = { text, author: author || best.author };
      else if (author && !best.author) best.author = decodeEntities(author);
    }
  }
  return best;
}

/**
 * The longest run of neighbouring paragraphs. Menus and link lists are mostly links, so they do not
 * count.
 * @param {string} html
 */
function longestParagraphRun(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(NOISE_BLOCKS, ' ');
  /** @type {string[][]} */
  const runs = [[]];
  let end = 0;
  for (const match of clean.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)) {
    const text = htmlToText(match[1]);
    if (!text) continue;
    const between = clean.slice(end, match.index);
    if (htmlToText(between).length > 400 || (runs.at(-1)?.length && isOtherBox(between)))
      runs.push([]);
    end = match.index + match[0].length;
    const linked = [...match[1].matchAll(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/gi)].reduce(
      (sum, [, label]) => sum + htmlToText(label).length,
      0,
    );
    if (text.length < MIN_PARAGRAPH || linked > text.length * 0.5 || NOISE_TEXT.test(text))
      continue;
    runs.at(-1)?.push(text);
  }
  return runs
    .map((run) => run.join('\n'))
    .reduce((longest, text) => (text.length > longest.length ? text : longest), '');
}

/**
 * @param {string} html
 * @returns {{ text: string, author: string } | null} Null when the page has no clear article.
 */
export function extractArticle(html) {
  const structured = structuredArticle(html);
  const paragraphs = longestParagraphRun(html);
  const text =
    structured.text.length >= Math.max(MIN_ARTICLE, paragraphs.length * 0.7)
      ? structured.text
      : paragraphs;
  const byline =
    /<meta[^>]*name=["'](?:author|byl)["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1] ?? '';
  return text.length >= MIN_ARTICLE
    ? { text, author: structured.author || decodeEntities(byline) }
    : null;
}
