// Chooses the best groups and stories by publisher count, trust, freshness and news value.

/**
 * @typedef {object} RankArticle
 * @property {number} id
 * @property {string} source_id
 * @property {string | null} [publisher]
 * @property {string} [title]
 * @property {string} region
 * @property {string} category_hint
 * @property {number} trust_weight
 * @property {number} published_ms
 */

const LOW_PRIORITY_PATTERNS = [
  /\b(?:top|best|worst)\s+\d+\b/i,
  /^\s*\d+\s+(?:things|ways|reasons|facts|tips|tricks|moments|movies|shows|songs|books|photos|pictures|places|gifts|gadgets|highlights|lessons|questions|best|worst|top)\b/i,
  /\b\d+\s+(?:best|worst|top|must-watch|must-read|things to know)\b/i,
  /\b(?:listicle|things to know|year in review|year-in-review|year in pictures|year in photos|year-ender|yearender|year ender|(?:annual|yearly|weekly|monthly)\s+round-?up|year[- ]end\s+(?:review|round-?up|recap|list|highlights|special)|looking back at 20\d\d|best of 20\d\d|worst of 20\d\d|biggest stories of 20\d\d|top stories of 20\d\d|rewind 20\d\d|recap of 20\d\d|highlights of 20\d\d|moments of 20\d\d|most searched|most watched|most read)\b/i,
  /\b(?:horoscope|zodiac|astrology|wordle|connections hints?|crossword|sudoku|trivia|quiz|optical illusion|brain ?teaser|riddle|gift guide|deals? of the day|discount code|fun facts?|in memoriam|(?:astronomy )?(?:picture|photo|image) of the (?:day|week|month))\b/i,
  /(?:ٹاپ|بہترین|بدترین)\s*[\d۰-۹]+/,
  /[\d۰-۹]+\s*(?:بہترین|بدترین|دلچسپ|حیران کن|چیزیں|باتیں|طریقے|وجوہات|لمحات|فلمیں|گانے)/,
  /(?:سال\s*(?:20\d\d|[۲۰][۰-۹]{3})?\s*کی\s*(?:اہم|بڑی|یادگار)\s*(?:جھلکیاں|خبریں|تصاویر)|سالانہ\s*(?:جائزہ|جھلکیاں)|فلیش بیک|الوداع\s*(?:20\d\d|[۲۰][۰-۹]{3}))/,
  /(?:آج کا دن کیسا رہے گا|ستاروں کی چال|ستاروں کا حال|زائچہ|پہیلی|کوئز|دلچسپ معلومات)/,
];

// A picture with a description. "In pictures" and "Image of the day" are not news.
const PICTURE_TITLE =
  /\b(?:apod|(?:picture|photo|photograph|image|video|shot)s? of the (?:day|week|month|year)|(?:in|week in|day in) (?:pictures|photos|images)|photo (?:gallery|essay)|picture gallery|(?:stunning|breathtaking|striking|beautiful|new) (?:image|photo|picture|view)s? (?:of|shows?|captures?|reveals?)|(?:image|photo|photograph|picture|view)s? (?:captures?|features?|depicts?|highlights?)|(?:hubble|webb|jwst|nasa|iss|astronaut|spacecraft)(?:['’]s)?(?: [\w-]+){0,3} (?:captures?|photographs?|snaps?|images?|views?|spots?|peers|gazes?|shows?|looks? (?:at|into)))\b|^\s*(?:photos?|pictures?|images?|gallery)\s*[:|]|(?:آج|دن|ہفتے|ہفتہ) کی (?:بہترین )?(?:تصویر|تصاویر)|تصویری (?:جھلکیاں|جھلک|کہانی|رپورٹ)|تصاویر میں|تصویر میں (?:دیکھا|دکھایا)/i;
const PICTURE_TEXT =
  /^\W*(?:in )?(?:this|the|these) (?:\w+[ -]){0,5}(?:image|photo|photograph|picture|view|mosaic)s?\b|^\W*(?:یہ|اس|ناسا کی|خلا سے لی گئی) (?:[^\s۔]+ ){0,4}(?:تصویر|تصاویر)/i;
// Something new happened, and the picture only shows it.
const PICTURE_EVENT =
  /\b(?:discover\w*|detect\w*|confirm\w*|found|finds?|launch\w*|land(?:s|ed|ing)?|crash\w*|announc\w*|kill\w*|dead|died|deaths?|arrest\w*|fake|leak\w*|bann?ed|award\w*|wins?|won|first(?:-ever)?|evidence|proves?|damage\w*|destr\w+|missing|attack\w*|strikes?|flood\w*|fire|court|police|study|scientists? (?:say|have))\b|دریافت|انکشاف|تصدیق|لانچ|ہلاک|جاں بحق|گرفتار|حملہ|حملے|تباہ|جعلی|پہلی بار|پولیس|عدالت|سیلاب/i;

const BREAKING_PATTERNS = [
  /^\s*(?:breaking|urgent|just in|live updates?|developing)\s*[:\-—]/i,
  /\b(?:breaking news|just in|live updates?|developing story)\b/i,
  /(?:^\s*(?:فوری|بریکنگ|تازہ ترین)\s*[:\-—]|بریکنگ نیوز|فوری خبر)/,
];

// Somebody comments on an event. "Says" and "announces" are not here, because they often report the
// event itself.
const REACTION_PATTERN =
  /\b(?:condemns?|condemned|denounces?|urges?|calls? (?:for|on|it|the|us|out)|calls?\b.*\b(?:act of war|unacceptable|illegal)|demands?|reacts?|reaction|slams?|critici[sz]es?|blasts? (?:us|trump|government)|welcomes?|praises?|hails?|warns?|defends?|voices?|expresses?|refuses? to (?:support|back|condemn)|(?:can ?not|can['’]?t|won['’]?t) support|closely monitoring|defiant|hits? back|rejects? (?:claims?|allegations?|criticism))\b|(?:مذمت|ردعمل|ردِعمل|رد عمل|مطالبہ|اپیل|خیرمقدم|تشویش|حمایت سے انکار|حمایت نہیں)/i;

const DEVICE =
  /\b(?:phones?|smartphones?|tablets?|smartwatch(?:es)?|earbuds|laptops?|foldables?|iphone|ipad|galaxy [a-z]?\d+\w*|redmi|vivo|oppo|xiaomi|infinix|tecno|realme|oneplus|honor \w*\d+|pixel \d+\w*|poco|itel|motorola|nothing phone|pad (?:fe|pro|air|\d+))\b|(?:اسمارٹ ?فون|موبائل فون|ٹیبلٹ|آئی فون|سام سنگ گلیکسی)/i;
const DEVICE_DETAILS =
  /\b(?:specs?|specifications?|leaks?|leaked|renders?|teas(?:es|ed|er)|launch(?:es|ed)? (?:in|with)|unveils?|price in|prices? and|features?|mah|chipset|battery|camera|megapixel|display|benchmark|geekbench|google play console|certification|colou?r options|hands[- ]on|review)\b|(?:فیچرز|قیمت سامنے|لیک|متعارف)/i;

const DEFAULT_EDITION_MAX_AGE = { '10:00': 18, default: 8 };

/**
 * Counts feeds from one publisher as one source.
 * @param {{ publisher?: string | null, source_id: string }} article
 */
export function publisherOf(article) {
  return article.publisher || article.source_id;
}

/** True for lists, yearly round-ups, horoscopes, puzzles and trivia. @param {string} [title] */
export function isLowPriorityTitle(title) {
  const text = String(title ?? '');
  return LOW_PRIORITY_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * True for a picture with a description and no new event, such as "Image of the day".
 * @param {string} [title]
 * @param {string} [text] The summary or the short text.
 */
export function isPicturePost(title, text) {
  const [head, body] = [String(title ?? ''), String(text ?? '')];
  if (
    /\b(?:picture|photo|photograph|image)s? of the (?:day|week|month)\b|آج کی (?:بہترین )?(?:تصویر|تصاویر)/i.test(
      `${head} ${body.slice(0, 200)}`,
    )
  )
    return true;
  if (PICTURE_EVENT.test(head)) return false;
  return (
    PICTURE_TITLE.test(head) || (PICTURE_TEXT.test(body) && !PICTURE_EVENT.test(body.slice(0, 300)))
  );
}

/**
 * True when a title reports a comment, a demand or a condemnation and not an event.
 * @param {string} [title]
 */
export function isReactionTitle(title) {
  return REACTION_PATTERN.test(String(title ?? ''));
}

/**
 * True for routine news about phones and gadgets: specifications, leaks, launches and prices.
 * @param {string} [title]
 */
export function isGadgetNews(title) {
  const text = String(title ?? '');
  return DEVICE.test(text) && DEVICE_DETAILS.test(text);
}

/**
 * Raises a story that several independent major publishers report. The first one changes nothing.
 * @param {number} majorPublishers
 */
export function coverageFactor(majorPublishers) {
  return 1 + 0.08 * Math.min(Math.max(majorPublishers - 1, 0), 4);
}

/**
 * Counts independent major publishers. Feeds of one publisher count once, and so do copies of one
 * agency report.
 * @param {Array<{ publisher?: string | null, source_id: string, is_major?: boolean,
 *   agency?: string | null }>} articles
 */
export function countMajorPublishers(articles) {
  const major = articles.filter((article) => article.is_major);
  const own = new Set(major.filter((article) => !article.agency).map(publisherOf));
  const agencies = new Set(
    major
      .filter((article) => article.agency && !own.has(publisherOf(article)))
      .map((article) => `agency ${article.agency}`),
  );
  return own.size + agencies.size;
}

/**
 * Ranks breaking news above normal news, and both well above lists, yearly round-ups and trivia.
 * @param {string} [title]
 */
export function editorialFactor(title) {
  const text = String(title ?? '');
  if (!text) return 1;
  if (isLowPriorityTitle(text)) return 0.3;
  if (BREAKING_PATTERNS.some((pattern) => pattern.test(text))) return 1.2;
  return 1;
}

/**
 * Maximum published age (in hours) for a story or headline in this edition.
 * Defaults: 18 hours for 10:00, 8 hours for other editions, 24 hours for importance >= 8.
 * @param {string | null | undefined} slot
 * @param {number | null | undefined} importance Null/undefined for headlines.
 * @param {any} [settings]
 */
export function maxPublishedAgeHours(slot, importance, settings = {}) {
  const limits = settings?.edition_max_age_hours ?? DEFAULT_EDITION_MAX_AGE;
  const base = slot && limits[slot] != null ? Number(limits[slot]) : Number(limits.default ?? 8);
  const majorImportance = Number(settings?.major_story_min_importance ?? 8);
  const majorAge = Number(settings?.major_story_max_age_hours ?? 24);
  if (importance != null && importance >= majorImportance) return Math.max(base, majorAge);
  return base;
}

/** @param {any} item */
export function publishedMsOf(item) {
  if (typeof item?.published_ms === 'number' && Number.isFinite(item.published_ms))
    return item.published_ms;
  if (item?.published_at) {
    const parsed = Date.parse(item.published_at);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * True when an item's published time is within the configured freshness window.
 * @param {number | null} publishedMs
 * @param {{ nowMs: number, slot?: string | null, importance?: number | null, settings?: any }}
 *   options
 */
export function isFreshEnough(
  publishedMs,
  { nowMs, slot = null, importance = null, settings = {} },
) {
  if (publishedMs === null || !Number.isFinite(publishedMs)) return false;
  const ageHours = Math.max(0, (nowMs - publishedMs) / 3600000);
  return ageHours <= maxPublishedAgeHours(slot, importance, settings);
}

/** @param {any} story */
function storyHeadlineOf(story) {
  return (
    story?.headline ??
    story?.en?.headline ??
    story?.content_en?.headline ??
    story?.ur?.headline ??
    story?.content_ur?.headline ??
    ''
  );
}

/**
 * More independent publishers, trusted sources, fresh news and breaking news score higher.
 * Lists, yearly round-ups and trivia score lower.
 * @param {RankArticle[]} group
 * @param {number} nowMs
 * @param {Record<string, number>} categoryWeights
 */
export function scoreGroup(group, nowMs, categoryWeights) {
  const sourceCount = new Set(group.map(publisherOf)).size;
  const trust = Math.max(...group.map((article) => article.trust_weight));
  const newest = Math.max(...group.map((article) => article.published_ms));
  const ageHours = Math.max(0, (nowMs - newest) / 3600000);
  const category = categoryWeights[group[0].category_hint] ?? 1;
  const quality = Math.max(...group.map((article) => editorialFactor(article.title)));
  return (1 + 0.6 * Math.log2(sourceCount)) * trust * category * quality * 0.5 ** (ageHours / 18);
}

/**
 * Keeps the best groups. Each region first gets a fair share, then the best of the rest fill up.
 * @template {RankArticle} T
 * @param {T[][]} groups
 * @param {{ nowMs: number, limit: number, minPerRegion: number, categoryWeights: Record<string,
 *   number> }} options
 * @returns {T[][]}
 */
export function rankGroups(groups, { nowMs, limit, minPerRegion, categoryWeights }) {
  const scored = groups
    .map((group) => ({ group, score: scoreGroup(group, nowMs, categoryWeights) }))
    .sort((a, b) => b.score - a.score || a.group[0].id - b.group[0].id);
  /** @type {Record<string, number>} */
  const perRegion = {};
  const guaranteed = scored.filter(({ group }) => {
    perRegion[group[0].region] = (perRegion[group[0].region] ?? 0) + 1;
    return perRegion[group[0].region] <= minPerRegion;
  });
  const chosen = new Set(
    [...guaranteed, ...scored.filter((item) => !guaranteed.includes(item))].slice(0, limit),
  );
  return scored.filter((item) => chosen.has(item)).map((item) => item.group);
}

/**
 * Gentle editorial adjustment for stories that already have an importance score,
 * so a title pattern can break ties without letting a weak story beat a major one.
 * @param {string} [title]
 */
function storyEditorialFactor(title) {
  const text = String(title ?? '');
  if (!text) return 1;
  if (isLowPriorityTitle(text)) return 0.85;
  if (BREAKING_PATTERNS.some((pattern) => pattern.test(text))) return 1.05;
  return 1;
}

/**
 * Combines importance, age and a bounded editorial adjustment when ordering stories for an edition.
 * @param {{ importance: number, published_ms?: number, published_at?: string, headline?: string,
 *   en?: any, content_en?: any, ur?: any, content_ur?: any }} story
 * @param {number | null} [nowMs]
 */
export function scoreStory(story, nowMs = null) {
  const quality = storyEditorialFactor(storyHeadlineOf(story));
  const publishedMs = publishedMsOf(story);
  if (nowMs === null || publishedMs === null) return story.importance * quality;
  const ageHours = Math.max(0, (nowMs - publishedMs) / 3600000);
  return story.importance * quality * 0.5 ** (ageHours / 24);
}
