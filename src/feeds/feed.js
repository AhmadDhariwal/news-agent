// Reads RSS 2.0, RSS 1.0 (RDF) and Atom feeds, and cleans their items for the database.
import { agencyOf } from './agency.js';
import {
  canonicalizeUrl,
  decodeEntities,
  htmlToText,
  normalizeTitle,
  parseFeedDate,
  safeUrl,
  truncate,
} from '../text/normalize.js';

const MAX_ITEMS = 150;

/** @param {string} xml @param {string[]} names The first tag that has text wins. */
function tagText(xml, names) {
  for (const name of names) {
    const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}\\s*>`, 'i').exec(xml);
    if (match?.[1].trim()) return match[1];
  }
  return '';
}

/** @param {string} tag @param {string} name */
function attribute(tag, name) {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return match ? decodeEntities(match[1] ?? match[2]) : '';
}

/** @param {string} item */
function itemLink(item) {
  const text = htmlToText(tagText(item, ['link']));
  if (text) return text;
  const links = item.match(/<link\s[^>]*>/gi) ?? [];
  const page = links.find((tag) => ['', 'alternate'].includes(attribute(tag, 'rel')));
  return page ? attribute(page, 'href') : '';
}

/** @param {string} item */
function itemImage(item) {
  const tags = item.match(/<(?:media:content|media:thumbnail|enclosure)\s[^>]*>/gi) ?? [];
  const media = tags.find(
    (tag) =>
      /image/i.test(attribute(tag, 'type') + attribute(tag, 'medium')) ||
      /\.(jpe?g|png|webp)(\?|$)/i.test(attribute(tag, 'url')),
  );
  if (media) return attribute(media, 'url');
  const inline = /<img\s[^>]*>/i.exec(
    decodeEntities(tagText(item, ['description', 'summary', 'content:encoded'])),
  );
  return inline ? attribute(inline[0], 'src') : '';
}

const TEXT_TAGS = ['description', 'summary', 'content:encoded', 'content'];

/**
 * WordPress adds a last sentence to every summary: "The post ... appeared first on ...".
 * @param {string} html
 */
const cleanText = (html) =>
  htmlToText(html).replace(
    /\s*The post .{1,300} (?:appeared|first appeared) (?:first )?on .{1,80}$/,
    '',
  );

/** @param {string} xml */
export function parseFeed(xml) {
  const items = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1\s*>/gi) ?? [];
  return items.slice(0, MAX_ITEMS).map((item) => ({
    title: htmlToText(tagText(item, ['title'])),
    url: itemLink(item),
    text: cleanText(tagText(item, TEXT_TAGS)),
    // Some feeds have a short description and the whole article in another field.
    fullText: TEXT_TAGS.map((tag) => cleanText(tagText(item, [tag]))).reduce(
      (longest, text) => (text.length > longest.length ? text : longest),
      '',
    ),
    author: htmlToText(tagText(item, ['dc:creator', 'author'])),
    image: itemImage(item),
    date: htmlToText(tagText(item, ['pubDate', 'dc:date', 'published', 'updated'])),
  }));
}

/**
 * Turns one feed into rows for the articles table. Only 500 characters of text are kept: from the
 * longest field when
 * the source may go to AI, otherwise from the publisher's own summary, because that one is shown
 * unchanged.
 * @param {string} xml
 * @param {{ language: string, ai_mode?: string }} source
 * @param {{ nowMs: number, maxAgeHours: number }} options
 */
export function cleanFeed(xml, source, { nowMs, maxAgeHours }) {
  const items = parseFeed(xml);
  if (items.length === 0) throw new Error('No news items found in the feed');
  const rows = new Map();
  for (const item of items) {
    const original = safeUrl(item.url);
    const canonical = canonicalizeUrl(item.url);
    const published = parseFeedDate(item.date, nowMs);
    if (!original || !canonical || !item.title || rows.has(canonical)) continue;
    if (nowMs - published > maxAgeHours * 3600000) continue;
    const agency = agencyOf({ author: item.author, text: item.fullText });
    rows.set(canonical, {
      original_url: original,
      canonical_url: canonical,
      title: truncate(item.title, 300),
      title_norm: normalizeTitle(item.title),
      snippet: truncate(source.ai_mode === 'full' && !agency ? item.fullText : item.text, 500),
      agency,
      language: source.language,
      image_url: safeUrl(item.image),
      published_at: new Date(published).toISOString(),
    });
  }
  return [...rows.values()];
}

/**
 * The longest text of every item, to be used in memory only.
 * @param {string} xml
 * @returns {Map<string, { text: string, author: string }>} By canonical address.
 */
export function feedTexts(xml) {
  const texts = new Map();
  for (const { url, fullText, author } of parseFeed(xml)) {
    const key = canonicalizeUrl(url);
    if (key && !texts.has(key)) texts.set(key, { text: fullText, author });
  }
  return texts;
}
