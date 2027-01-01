// Reads RSS 2.0, RSS 1.0 (RDF) and Atom feeds, and cleans their items for the database.
import { isPartyStatement } from '../ai/government-claims.js';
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

// Returns the contents of the first matching tag that has non-empty text.
function tagText(xml, names) {
  for (const name of names) {
    const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}\\s*>`, 'i').exec(xml);
    if (match?.[1].trim()) return match[1];
  }
  return '';
}

function attribute(tag, name) {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  if (!match) return '';
  return decodeEntities(match[1] ?? match[2]);
}

function itemLink(item) {
  const text = htmlToText(tagText(item, ['link']));
  if (text) return text;
  const links = item.match(/<link\s[^>]*>/gi) ?? [];
  const page = links.find((tag) => ['', 'alternate'].includes(attribute(tag, 'rel')));
  if (!page) return '';
  return attribute(page, 'href');
}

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
  if (!inline) return '';
  return attribute(inline[0], 'src');
}

const TEXT_TAGS = ['description', 'summary', 'content:encoded', 'content'];

// WordPress adds a last sentence to every summary: "The post ... appeared first on ...".
const cleanText = (html) =>
  htmlToText(html).replace(
    /\s*The post .{1,300} (?:appeared|first appeared) (?:first )?on .{1,80}$/,
    '',
  );

export function parseFeed(xml) {
  const items = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1\s*>/gi) ?? [];
  return items.slice(0, MAX_ITEMS).map((item) => {
    // Some feeds have a short description and the whole article in another field.
    let fullText = '';
    for (const tag of TEXT_TAGS) {
      const candidate = cleanText(tagText(item, [tag]));
      if (candidate.length > fullText.length) fullText = candidate;
    }
    return {
      title: htmlToText(tagText(item, ['title'])),
      url: itemLink(item),
      text: cleanText(tagText(item, TEXT_TAGS)),
      fullText,
      author: htmlToText(tagText(item, ['dc:creator', 'author'])),
      image: itemImage(item),
      date: htmlToText(tagText(item, ['pubDate', 'dc:date', 'published', 'updated'])),
    };
  });
}

// Turns one feed into rows for the articles table. Only 500 characters of text are kept: from the
// longest field when the source may go to AI, otherwise from the publisher's own summary, because
// that one is shown unchanged.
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
    if (isPartyStatement({ title: item.title, url: original, source_id: source.id })) continue;
    const agency = agencyOf({ author: item.author, text: item.fullText });
    let rawSnippet = item.text;
    if (source.ai_mode === 'full' && !agency) rawSnippet = item.fullText;
    rows.set(canonical, {
      original_url: original,
      canonical_url: canonical,
      title: truncate(item.title, 300),
      title_norm: normalizeTitle(item.title),
      snippet: truncate(rawSnippet, 500),
      agency,
      language: source.language,
      image_url: safeUrl(item.image),
      published_at: new Date(published).toISOString(),
    });
  }
  return [...rows.values()];
}

// Maps each canonical address to the item's longest text and author, for use in memory only.
export function feedTexts(xml) {
  const texts = new Map();
  for (const { url, fullText, author } of parseFeed(xml)) {
    const key = canonicalizeUrl(url);
    if (key && !texts.has(key)) texts.set(key, { text: fullText, author });
  }
  return texts;
}
