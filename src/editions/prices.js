// Prices and rules that are valid only until a certain day.
import { addDays, dayIn, HOME_ZONE, isoDay, replaceDates } from '../text/dates.js';

const PRICE_SUBJECTS = {
  petrol: /\b(?:petrol|gasoline|fuel|petroleum)\b|پیٹرول|پٹرول/i,
  diesel: /\b(?:diesel|HSD|fuel|petroleum)\b|ڈیزل|پیٹرولیم|پٹرولیم/i,
  gold: /\bgold\b|سونا|سونے کی/i,
  electricity: /\b(?:electricity|power) (?:tariff|price|rate)|بجلی (?:کی قیمت|مہنگی|سستی)/i,
  gas: /\b(?:LPG|gas) (?:tariff|price|rate)|(?:ایل پی جی|گیس) (?:کی قیمت|مہنگی|سستی)/i,
};
const PRICE_WORD =
  /\b(?:prices?|priced|rates?|per (?:lit(?:re|er)|tola|kg|unit)|cheaper|costlier|tariffs?|(?:petrol|diesel) (?:up|down|unchanged))\b|قیمت|نرخ|مہنگ|سستا|سستی|فی (?:لیٹر|تولہ|کلو|یونٹ)/i;
// "Refineries lose Rs32 billion under the petrol pricing formula" is not a new price.
const NOT_A_PRICE =
  /\b(?:refiner\w*|formula|levy|loss(?:es)?|smuggl\w*|protest\w*|shortage|inflation|imports?|exports?)\b|ریفائنر|فارمول|لیوی|نقصان|اسمگل|احتجاج|قلت|مہنگائی|درآمد|برآمد/i;
const RULE = /\b(?:bans?|banned|section 144|curfew|restrictions?)\b|پابندی|دفعہ 144|کرفیو/i;

// The goods whose price a title reports, such as ["petrol", "diesel"].
export function priceSubjectsOf(title) {
  const text = String(title ?? '');
  if (!PRICE_WORD.test(text) || NOT_A_PRICE.test(text)) return [];
  return Object.keys(PRICE_SUBJECTS).filter((subject) => PRICE_SUBJECTS[subject].test(text));
}

const DAY = '⟦([\\d-]+)⟧';
const UNTIL = [
  new RegExp(
    `\\b(?:until|till|up to|(?:effective|valid|applicable) (?:for|until|till|through))\\s+(?:the )?(?:\\p{L}+day,?\\s+)?${DAY}`,
    'giu',
  ),
  new RegExp(`${DAY}\\s*تک`, 'gu'),
];
const FOR_DAY = [
  new RegExp(`\\bfor\\s+(?:\\p{L}+day,?\\s+)?${DAY}`, 'giu'),
  new RegExp(`${DAY}\\s*(?:کے لیے|کے لئے|کیلیے|کیلئے)`, 'gu'),
];
const NEXT_DAY =
  /\bfor (?:one|a single|the next) day\b|(?:اگلے|آئندہ) (?:ایک )?روز (?:کے لیے|کے لئے|کیلیے|کیلئے)/i;

// The last day (YYYY-MM-DD) on which the price or rule of a report is valid, or null.
export function lastValidDay({ title, text, published_ms, time_zone = HOME_ZONE }) {
  const isPrice = priceSubjectsOf(title).length > 0;
  if (!published_ms || (!isPrice && !RULE.test(title))) return null;
  const published = dayIn(published_ms, time_zone);
  const marked = replaceDates(`${title}\n${text ?? ''}`, (part, date) => {
    const day = isoDay(date, published);
    return day ? `⟦${day}⟧` : part;
  });
  const patterns = isPrice ? [...UNTIL, ...FOR_DAY] : UNTIL;
  const days = patterns
    .flatMap((pattern) => [...marked.matchAll(pattern)].map(([, day]) => day))
    // "Prices rose until 24 December" is about the past. A newer report can join the story later.
    .filter((day) => day >= addDays(published, -2));
  if (isPrice && NEXT_DAY.test(marked)) days.push(addDays(published, 1));
  return days.sort().at(-1) ?? null;
}

// The last valid day of a story: the one saved with its text, or the one its text or reports give.
export function validUntil(story) {
  const contents = [story.content_en, story.content_ur].filter(Boolean);
  const saved = contents.map((content) => content.valid_until).find(Boolean);
  if (saved) return saved;
  const reports = contents.map((content) => ({
    title: content.headline,
    text: content.what_happened,
    published_ms: story.published_ms,
  }));
  if (reports.length === 0)
    for (const { title, snippet, published_ms } of story.articles ?? [])
      reports.push({ title, text: snippet, published_ms });
  return reports.map(lastValidDay).filter(Boolean).sort().at(-1) ?? null;
}

// Of several reports about one price only the newest one is used. Other reports stay.
export function newestPriceOnly(articles) {
  const isOlder = (article, other) =>
    other.published_ms > article.published_ms &&
    priceSubjectsOf(other.title).some((subject) =>
      priceSubjectsOf(article.title).includes(subject),
    );
  return articles.filter((article) => !articles.some((other) => isOlder(article, other)));
}
