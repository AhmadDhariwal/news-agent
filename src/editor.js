// The decisions of the AI Editor that do not need AI, and the fallback when AI is not available.
import { wholeSentences } from './check-text.js';
import { canAutoMerge, groupByPairs } from './dedupe.js';
import { planEdition, takeTurns } from './edition-plan.js';
import { findCoveredHeadlines, matchHeadlines, placesOf, removeRepeatedEvents } from './match.js';
import { namesPakistani } from './pakistan.js';
import { countMajorPublishers, isFreshEnough, isGadgetNews, isLowPriorityTitle, publisherOf, rankGroups } from './rank.js';
import { regionOfSource } from './regions.js';

/**
 * Keeps only pairs whose titles are almost identical and agree in numbers and direction words.
 * @param {any[]} articles
 * @param {Array<{ a: number, b: number }>} pairs
 * @param {number} [minSimilarity]
 */
function splitPairs(articles, pairs, minSimilarity = 0.78) {
  const byId = new Map(articles.map((article) => [article.id, article]));
  /** @type {Array<{ a: number, b: number }>} */
  const auto = [];
  /** @type {Array<{ a: number, b: number }>} */
  const hints = [];
  for (const pair of pairs) {
    const left = byId.get(pair.a);
    const right = byId.get(pair.b);
    if (!left || !right) continue;
    if (canAutoMerge(left.title, right.title, minSimilarity)) auto.push(pair);
    else hints.push(pair);
  }
  return { auto, hints, byId };
}

/**
 * Groups new articles only when titles can safely auto-merge.
 * Other similar pairs stay separate and are passed to Gemini as hints.
 * Restricted (headline_only) articles are never hidden as repeats.
 * @param {{ articles: any[], pairs: Array<{ a: number, b: number }>, nowMs: number, settings: any }} input
 */
export function chooseCandidates({ articles, pairs, nowMs, settings }) {
  const { auto, hints, byId } = splitPairs(articles, pairs, settings?.auto_merge_similarity ?? 0.78);
  const groups = groupByPairs(articles, auto).map((group) => ({
    fresh: group.filter((article) => article.story_id === null),
    linked: group.map((article) => article.story_id).filter((id) => id !== null).sort((a, b) => b - a)[0] ?? null,
  })).filter(({ fresh }) => fresh.length > 0);

  const forAi = groups.filter(({ fresh }) => fresh.some((article) => article.ai_mode === 'full'));
  const linkedTo = new Map(forAi.map(({ fresh, linked }) => [fresh, linked]));
  const ranked = rankGroups(forAi.map(({ fresh }) => fresh), {
    nowMs, limit: settings.max_candidates, minPerRegion: settings.min_candidates_per_region, categoryWeights: settings.category_weights,
  });

  const candidates = ranked.map((group) => {
    const allowed = group.filter((article) => article.ai_mode === 'full');
    const best = [...allowed].sort((a, b) => b.trust_weight - a.trust_weight || b.snippet.length - a.snippet.length || a.id - b.id)[0];
    return {
      ...best,
      linked_story_id: linkedTo.get(group) ?? null,
      hint_story_id: null,
      similar_article_ids: /** @type {number[]} */ ([]),
      article_ids: group.map((article) => article.id),
      full_article_ids: allowed.map((article) => article.id),
      source_count: new Set(group.map(publisherOf)).size,
    };
  });

  /** @type {Map<number, typeof candidates[number]>} */
  const fullToCandidate = new Map();
  for (const candidate of candidates) {
    for (const id of candidate.full_article_ids) fullToCandidate.set(id, candidate);
  }
  /** @type {Map<number, Set<number>>} */
  const similarMap = new Map(candidates.map((candidate) => [candidate.id, new Set()]));
  for (const { a, b } of hints) {
    for (const [leftId, rightId] of [[a, b], [b, a]]) {
      const candidate = fullToCandidate.get(leftId);
      const other = byId.get(rightId);
      if (!candidate || !other) continue;
      if (other.story_id !== null) {
        if (candidate.linked_story_id === null && (candidate.hint_story_id === null || other.story_id > candidate.hint_story_id)) {
          candidate.hint_story_id = other.story_id;
        }
      } else {
        const otherCandidate = fullToCandidate.get(rightId);
        if (otherCandidate && otherCandidate.id !== candidate.id) similarMap.get(candidate.id)?.add(otherCandidate.id);
      }
    }
  }
  for (const candidate of candidates) {
    candidate.similar_article_ids = [...(similarMap.get(candidate.id) ?? [])].sort((x, y) => x - y);
  }

  return { candidates };
}

const MAX_GADGET_IMPORTANCE = 3;

const PAKISTANI = /pakistan|islamabad|rawalpindi|پاکستان|اسلام آباد|راولپنڈی/i;
const HOME_PLACES = new Set(['pakistan', 'kashmir', 'gilgit', 'karachi', 'lahore', 'peshawar', 'quetta', 'punjab', 'sindh', 'balochistan', 'kp']);

/** A title that names other countries, but no place, leader, party or institution of Pakistan. India or Afghanistan alone is often news about Pakistan. @param {string} title */
function isFromAbroad(title) {
  const places = placesOf(title);
  return !PAKISTANI.test(title) && !namesPakistani(title) && !places.some((place) => HOME_PLACES.has(place)) && places.some((place) => !['india', 'afghanistan'].includes(place));
}

/** The place and subject of a story that Gemini did not sort. @param {any} candidate */
const guessPlace = (candidate) => {
  const isPakistan = candidate.region === 'pakistan' && candidate.category_hint !== 'world';
  if (isPakistan && isFromAbroad(candidate.title)) return { country: null, world_region: null, topic: 'other', ...(candidate.category_hint === 'pakistan' ? { category: 'world' } : {}) };
  return { country: isPakistan ? 'Pakistan' : null, world_region: isPakistan ? 'south-asia' : regionOfSource(candidate.region), topic: 'other' };
};

/**
 * Turns the sorting answer into rows. Without an answer every candidate becomes its own story,
 * using only auto-merged links as repeats and scoring low-priority list/trivia titles as weak.
 * Restricted (headline_only) articles are never attached to a repeat.
 * @param {any[]} candidates
 * @param {any[] | null} answer
 */
export function sortedStories(candidates, answer) {
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const stories = answer ?? candidates.map((candidate) => ({
    article_ids: [candidate.id],
    existing_story_id: candidate.linked_story_id,
    category: candidate.category_hint,
    importance: isLowPriorityTitle(candidate.title) ? 2 : Math.min(8, 4 + candidate.source_count),
    status: candidate.linked_story_id === null ? 'new' : 'repeat',
    ...guessPlace(candidate),
  }));
  return stories.map((story) => {
    const titles = story.article_ids.map((/** @type {number} */ id) => byId.get(id).title);
    return {
      ...story,
      importance: titles.every(isGadgetNews) ? Math.min(MAX_GADGET_IMPORTANCE, story.importance) : story.importance,
      headline: titles[0],
      article_ids: story.article_ids.flatMap((/** @type {number} */ id) => {
        const candidate = byId.get(id);
        return story.status === 'repeat' && candidate.full_article_ids ? candidate.full_article_ids : candidate.article_ids;
      }),
    };
  });
}

/**
 * Turns the joining answer into changes. Of several stories about one event, one that the reader already got stays
 * the main one, so an older report can never come after its update.
 * @param {Array<{ relation: 'same' | 'related', story_ids: number[] }>} groups
 * @param {Array<{ story_id: number, state: 'sent' | 'ready' | 'waiting', importance: number, published_ms: number }>} stories
 */
export function planJoins(groups, stories) {
  const byId = new Map(stories.map((story) => [story.story_id, story]));
  const order = { sent: 0, ready: 1, waiting: 2 };
  /** @type {Map<number, number>} */
  const joinedInto = new Map();
  const joins = groups.filter(({ relation }) => relation === 'same').map(({ story_ids }) => {
    const members = story_ids.map((id) => byId.get(id)).filter((story) => story !== undefined)
      .sort((a, b) => order[a.state] - order[b.state] || b.importance - a.importance || b.published_ms - a.published_ms || a.story_id - b.story_id);
    const [keep, ...others] = members;
    for (const other of others) joinedInto.set(other.story_id, keep.story_id);
    return {
      keep: keep.story_id,
      drop: others.map((story) => story.story_id),
      importance: Math.max(...members.map((story) => story.importance)),
      // The finished text is written again only when a newer report was added.
      rewrite: keep.state !== 'waiting' && others.some((story) => story.state === 'waiting' && story.published_ms > keep.published_ms),
    };
  });
  const events = groups.filter(({ relation }) => relation === 'related').map(({ story_ids }) => {
    const ids = [...new Set(story_ids.map((id) => joinedInto.get(id) ?? id))];
    return { event_id: Math.min(...ids), story_ids: ids };
  }).filter(({ story_ids }) => story_ids.length > 1);
  return { joins, events };
}

/** Counts the publishers of a story and of the restricted headlines about it. @param {any} story @param {any[]} matched */
const majorCount = (story, matched) => countMajorPublishers([...(story.articles ?? story.coverage ?? []), ...matched]);

/**
 * Picks the stories that need text: first those for this email, then every other good and fresh one. The lead is first,
 * and the sections take turns.
 * Restricted headlines are only counted here.
 * @param {{ waiting: any[], ready: any[], headlines?: any[], nowMs: number, slot?: string | null, settings: any }} input
 * @returns {any[]} With is_selected and is_lead.
 */
export function chooseStoriesToWrite({ waiting, ready, headlines = [], nowMs, slot = null, settings }) {
  const all = [...ready, ...waiting.map((story) => ({ ...story, is_waiting: true, source_titles: story.articles?.map((/** @type {any} */ article) => article.title) }))];
  const matches = matchHeadlines(all, headlines);
  for (const story of all) story.major_count = majorCount(story, matches.get(story) ?? []);
  const { chosen, left_out } = planEdition(all, { settings, nowMs, slot });
  const isUseful = (/** @type {string} */ reason) => !['not important enough', 'too old'].includes(reason);
  const [lead, ...rest] = chosen;
  return [
    ...(lead ? [{ ...lead, is_selected: true, is_lead: true }] : []),
    ...takeTurns(rest).map((story) => ({ ...story, is_selected: true, is_lead: false })),
    ...takeTurns(left_out.filter(({ reason }) => isUseful(reason)).map(({ story }) => story)).map((story) => ({ ...story, is_selected: false, is_lead: false })),
  ].filter((story) => story.is_waiting).slice(0, settings.max_written ?? 60);
}

/** The publisher's own reports first, then agency copies. The most trusted and longest text leads. @param {any[]} articles */
export function orderArticles(articles) {
  return [...articles].sort((a, b) => Number(Boolean(a.agency)) - Number(Boolean(b.agency)) || Number(Boolean(a.ownership)) - Number(Boolean(b.ownership))
    || (b.text ?? b.snippet).length - (a.text ?? a.snippet).length || b.published_ms - a.published_ms);
}

/** @param {any} article */
const originalText = (article) => ({ headline: article.title, what_happened: wholeSentences(article.snippet), why_it_matters: null, background: null, conflicting_reports: null, reading: null });

const SOURCE_ORDER = ['page', 'feed_full', 'feed_summary'];
const sourceRow = (/** @type {any} */ article) => ({ url: article.url, source_name: article.source_name, title: article.title, label: article.ownership ?? null });

/**
 * Builds the rows for story_versions from the accepted answers. Names and links always come from the database.
 * @param {any[]} stories
 * @param {any[]} answers
 */
export function writtenVersions(stories, answers) {
  return stories.flatMap((story) => {
    const text = answers.find((item) => item.story_ref === story.story_id);
    if (!text) return [];
    const used = orderArticles(story.articles.filter((/** @type {any} */ article) => article.ai_mode === 'full'));
    const bySource = new Map([...used].reverse().map((article) => [article.source_name, article]));
    return [{
      story_id: story.story_id,
      what_changed: story.previous ? text.what_changed : null,
      content_en: text.english,
      content_ur: text.urdu,
      is_ai: true,
      image_url: used.find((article) => article.image_url)?.image_url ?? null,
      published_at: new Date(Math.max(...used.map((article) => article.published_ms))).toISOString(),
      text_source: SOURCE_ORDER.find((kind) => used.some((article) => (article.text_source ?? 'feed_summary') === kind)),
      sources: [...bySource.values()].map(sourceRow),
    }];
  });
}

/**
 * Collects the answers of one round of writing questions.
 * @param {any[]} stories @param {any[]} questions @param {any[]} answers @param {number} attempt
 * @returns {{ versions: any[], refused: Array<{ story_id: number, attempt: number, reason: string }>, weak: number[] }} weak: old news, which gets a low importance.
 */
export function collectTexts(stories, questions, answers, attempt) {
  const byIndex = new Map(answers.map((answer) => [answer.index, answer]));
  /** @type {any[]} */
  const written = [];
  /** @type {Array<{ story_id: number, attempt: number, reason: string }>} */
  const refused = [];
  /** @type {number[]} */
  const weak = [];
  for (const { index, known } of questions.filter((question) => !question.nothing)) {
    const answer = byIndex.get(index);
    if (answer?.ok) {
      written.push(...answer.result.stories);
      weak.push(...answer.result.weak);
      refused.push(...answer.result.refused.map((/** @type {any} */ item) => ({ story_id: item.story_ref, attempt, reason: item.reason })));
      refused.push(...answer.result.stories.filter((/** @type {any} */ story) => story.note).map((/** @type {any} */ story) => ({ story_id: story.story_ref, attempt, reason: `accepted with a fault: ${story.note}` })));
    } else refused.push(...known.stories.map((/** @type {any} */ story) => ({ story_id: story.story_ref, attempt, reason: answer?.error ?? 'No answer' })));
  }
  return { versions: writtenVersions(stories, written), refused, weak };
}

/**
 * The version of a story without AI. It uses one article only, in its own language, so two reports are never mixed.
 * @param {any[]} stories
 */
export function originalVersions(stories) {
  return stories.map((story) => {
    const allowed = story.articles.filter((/** @type {any} */ article) => article.ai_mode === 'full');
    const [article] = orderArticles((allowed.length > 0 ? allowed : story.articles).map((/** @type {any} */ item) => ({ ...item, text: undefined })));
    return {
      story_id: story.story_id,
      what_changed: null,
      content_en: article.language === 'en' ? originalText(article) : null,
      content_ur: article.language === 'ur' ? originalText(article) : null,
      is_ai: false,
      image_url: article.image_url ?? null,
      published_at: new Date(article.published_ms).toISOString(),
      text_source: 'feed_summary',
      sources: [sourceRow(article)],
    };
  });
}

const MAX_READ_ALSO = 3;

/**
 * Chooses the stories of the email and gives them "Read also" links to restricted reports about the same event.
 * @param {{ stories: any[], headlines: any[], nowMs: number, slot?: string | null, settings: any }} input headlines: restricted articles.
 */
export function buildEdition({ stories, headlines, nowMs, slot = null, settings }) {
  const recent = headlines.filter((headline) => !headline.story_id);
  const prepared = stories.map((story) => ({ ...story, headline: (story.content_en ?? story.content_ur)?.headline }));
  const matches = matchHeadlines(prepared, recent);
  for (const story of prepared) {
    const attached = headlines.filter((headline) => headline.story_id && headline.story_id === story.story_id);
    story.restricted = [...attached, ...(matches.get(story) ?? [])];
    story.major_count = majorCount(story, story.restricted);
  }
  const { chosen, left_out } = planEdition(prepared, { settings, nowMs, slot });
  for (const story of chosen) {
    /** @type {Map<string, any>} */
    const byPublisher = new Map();
    for (const headline of [...story.restricted].sort((a, b) => b.trust_weight - a.trust_weight || b.published_ms - a.published_ms)) {
      if (!byPublisher.has(publisherOf(headline))) byPublisher.set(publisherOf(headline), { name: headline.source_name, title: headline.title, url: headline.url, label: headline.ownership ?? null });
    }
    story.read_also = [...byPublisher.values()].slice(0, MAX_READ_ALSO);
  }
  // A headline about a story that did not fit can still be shown as a headline. One the reader already knows cannot.
  const seen = [...chosen, ...left_out.filter(({ story }) => story.was_sent).map(({ story }) => story)];
  const usedIds = new Set(seen.flatMap((story) => story.restricted.map((/** @type {any} */ headline) => headline.id)));
  return { chosen, left_out, used_headline_ids: [...usedIds] };
}

/**
 * Chooses "More headlines": sources that must not go to AI, fresh for this edition, one line per event,
 * nothing that was shown before or that is about a story of this email, in English or Urdu.
 * Shows the publisher's own RSS summary unchanged (up to 300 chars) only when terms allow it.
 * @param {{ articles: any[], pairs: Array<{ a: number, b: number }>, shownBeforeMs: number, nowMs: number, slot?: string | null, settings: any, usedIds?: number[], knownTitles?: string[], stories?: any[] }} input
 */
export function chooseHeadlines({ articles, pairs, shownBeforeMs, nowMs, slot = null, settings, usedIds = [], knownTitles = [], stories = [] }) {
  const covered = findCoveredHeadlines(stories, articles);
  const { auto } = splitPairs(articles, pairs, settings?.auto_merge_similarity ?? 0.78);
  const groups = groupByPairs(articles, auto)
    .filter((group) => !group.every((article) => isLowPriorityTitle(article.title)))
    .filter((group) => group.every((article) => article.fetched_ms > shownBeforeMs && !article.story_id && !usedIds.includes(article.id) && !covered.has(article.id)))
    .filter((group) => {
      const newest = Math.max(...group.map((article) => article.published_ms));
      return isFreshEnough(newest, { nowMs, slot, importance: null, settings });
    });
  const ranked = rankGroups(groups, { nowMs, limit: groups.length, minPerRegion: 2, categoryWeights: settings.category_weights });
  // Every region keeps its two best lines, and repeated events are removed before the list is cut.
  const best = removeRepeatedEvents(ranked.map((group) => [...group].sort((a, b) => b.trust_weight - a.trust_weight || b.published_ms - a.published_ms)[0]), knownTitles);
  return rankGroups(best.map((article) => [article]), { nowMs, limit: settings.max_headlines, minPerRegion: 2, categoryWeights: settings.category_weights })
    .map(([{ source_name, title, url, language, snippet, show_summary }]) => {
      const raw = show_summary && typeof snippet === 'string' ? snippet.trim() : '';
      const summary = raw && raw !== title.trim() ? wholeSentences(raw, 300) || null : null;
      return { source: source_name, title, url, language, ...(summary ? { summary } : {}) };
    });
}
