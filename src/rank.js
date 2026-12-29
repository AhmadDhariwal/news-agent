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
  /\b(?:listicle|things to know|year in review|year-in-review|year in pictures|year in photos|year-ender|yearender|year ender|annual roundup|round-?up|year-end|year end|looking back at 20\d\d|best of 20\d\d|worst of 20\d\d|biggest stories of 20\d\d|top stories of 20\d\d|rewind 20\d\d|recap of 20\d\d|highlights of 20\d\d|moments of 20\d\d|most searched|most watched|most read)\b/i,
  /\b(?:horoscope|zodiac|astrology|wordle|connections hints?|crossword|sudoku|trivia|quiz|optical illusion|brain ?teaser|riddle|viral video|netizens|fans react|internet reacts|memes?|gift guide|deals? of the day|discount code|fun facts?)\b/i,
  /(?:ٹاپ|بہترین|بدترین)\s*[\d۰-۹]+/,
  /[\d۰-۹]+\s*(?:اہم|بہترین|بدترین|دلچسپ|حیران کن|چیزیں|باتیں|طریقے|وجوہات|لمحات|فلمیں|گانے)/,
  /(?:سال\s*(?:20\d\d|[۲۰][۰-۹]{3})|(?:20\d\d|[۲۰][۰-۹]{3})\s*کا سال|گزشتہ سال|سال\s*کی\s*اہم\s*جھلکیاں|فلیش بیک|الوداع\s*(?:20\d\d|[۲۰][۰-۹]{3}))/,
  /(?:آج کا دن کیسا رہے گا|ستاروں کی چال|ستاروں کا حال|زائچہ|پہیلی|کوئز|دلچسپ معلومات|وائرل ویڈیو|سوشل میڈیا صارفین|شائقین کا ردعمل|میمز)/,
];

const BREAKING_PATTERNS = [
  /\b(?:breaking|urgent|just in|live updates?|developing)\b/i,
  /(?:فوری|بریکنگ|تازہ ترین)/,
];

const DEFAULT_EDITION_MAX_AGE = { '10:00': 18, default: 8 };

/** Counts feeds from one publisher as one source. @param {{ publisher?: string | null, source_id: string }} article */
export function publisherOf(article) {
  return article.publisher || article.source_id;
}

/** True for lists, yearly round-ups, horoscopes, puzzles and trivia. @param {string} [title] */
export function isLowPriorityTitle(title) {
  const text = String(title ?? '');
  return LOW_PRIORITY_PATTERNS.some((pattern) => pattern.test(text));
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
  const base = (slot && limits[slot] != null) ? Number(limits[slot]) : Number(limits.default ?? 8);
  const majorImportance = Number(settings?.major_story_min_importance ?? 8);
  const majorAge = Number(settings?.major_story_max_age_hours ?? 24);
  if (importance != null && importance >= majorImportance) return Math.max(base, majorAge);
  return base;
}

/** @param {any} item */
export function publishedMsOf(item) {
  if (typeof item?.published_ms === 'number' && Number.isFinite(item.published_ms)) return item.published_ms;
  if (item?.published_at) {
    const parsed = Date.parse(item.published_at);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * True when an item's published time is within the configured freshness window.
 * @param {number | null} publishedMs
 * @param {{ nowMs: number, slot?: string | null, importance?: number | null, settings?: any }} options
 */
export function isFreshEnough(publishedMs, { nowMs, slot = null, importance = null, settings = {} }) {
  if (publishedMs === null || !Number.isFinite(publishedMs)) return false;
  const ageHours = Math.max(0, (nowMs - publishedMs) / 3600000);
  return ageHours <= maxPublishedAgeHours(slot, importance, settings);
}

/** @param {any} story */
function storyHeadlineOf(story) {
  return story?.headline ?? story?.en?.headline ?? story?.content_en?.headline ?? story?.ur?.headline ?? story?.content_ur?.headline ?? '';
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
 * @param {{ nowMs: number, limit: number, minPerRegion: number, categoryWeights: Record<string, number> }} options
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
  const chosen = new Set([...guaranteed, ...scored.filter((item) => !guaranteed.includes(item))].slice(0, limit));
  return scored.filter((item) => chosen.has(item)).map((item) => item.group);
}

/**
 * Combines importance, age and editorial priority when ordering stories for an edition.
 * @param {{ importance: number, published_ms?: number, published_at?: string, headline?: string, en?: any, content_en?: any, ur?: any, content_ur?: any }} story
 * @param {number | null} [nowMs]
 */
export function scoreStory(story, nowMs = null) {
  const quality = editorialFactor(storyHeadlineOf(story));
  const publishedMs = publishedMsOf(story);
  if (nowMs === null || publishedMs === null) return story.importance * quality;
  const ageHours = Math.max(0, (nowMs - publishedMs) / 3600000);
  return story.importance * quality * 0.5 ** (ageHours / 24);
}

/**
 * Fills an edition with fresh, important stories first, with a limit per category.
 * Old or weak stories are excluded and never used to fill free places.
 * @template {{ category: string, importance: number, published_ms?: number, published_at?: string }} T
 * @param {T[]} stories
 * @param {{ limit: number, maxPerCategory: number, minImportance?: number, nowMs?: number | null, slot?: string | null, settings?: any }} options
 * @returns {T[]}
 */
export function balanceStories(stories, { limit, maxPerCategory, minImportance = 4, nowMs = null, slot = null, settings = {} }) {
  const eligible = stories.filter((story) => {
    if (story.importance < minImportance) return false;
    if (nowMs !== null) {
      const publishedMs = publishedMsOf(story);
      if (publishedMs !== null && !isFreshEnough(publishedMs, { nowMs, slot, importance: story.importance, settings })) return false;
    }
    return true;
  });
  const sorted = [...eligible].sort((a, b) => scoreStory(b, nowMs) - scoreStory(a, nowMs) || b.importance - a.importance);
  /** @type {Record<string, number>} */
  const counts = {};
  const first = sorted.filter((story) => {
    counts[story.category] = (counts[story.category] ?? 0) + 1;
    return counts[story.category] <= maxPerCategory;
  });
  const chosen = new Set([...first, ...sorted.filter((story) => !first.includes(story))].slice(0, limit));
  return sorted.filter((story) => chosen.has(story));
}
