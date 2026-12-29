// The decisions of the AI Editor that do not need AI, and the fallback when AI is not available.
import { canAutoMerge, groupByPairs } from './dedupe.js';
import { truncate } from './normalize.js';
import { balanceStories, isFreshEnough, isLowPriorityTitle, publisherOf, rankGroups } from './rank.js';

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
  }));
  return stories.map((story) => ({
    ...story,
    headline: byId.get(story.article_ids[0]).title,
    article_ids: story.article_ids.flatMap((/** @type {number} */ id) => {
      const candidate = byId.get(id);
      return story.status === 'repeat' && candidate.full_article_ids ? candidate.full_article_ids : candidate.article_ids;
    }),
  }));
}

/**
 * Picks the stories that need text, so that finished and new stories together fill one edition.
 * Applies freshness, minimum importance, and importance+age ordering.
 * @param {{ waiting: any[], ready: any[], nowMs?: number | null, slot?: string | null, settings: any }} input
 */
export function chooseStoriesToWrite({ waiting, ready, nowMs = null, slot = null, settings }) {
  const all = [...ready.map((story) => ({ ...story, isReady: true })), ...waiting];
  return balanceStories(all, {
    limit: settings.max_stories,
    maxPerCategory: settings.max_stories_per_category,
    minImportance: settings.min_importance ?? 4,
    nowMs,
    slot,
    settings,
  }).filter((story) => !story.isReady);
}

/** @param {any} article */
const originalText = (article) => ({ headline: article.title, what_happened: article.snippet, why_it_matters: null, background: null, conflicting_reports: null });

/**
 * Builds the rows for story_versions, with AI text or with the original headline and summary.
 * Names and links always come from the database, never from the answer.
 * @param {any[]} stories
 * @param {any[] | null} answer
 */
export function storyVersions(stories, answer) {
  return stories.map((story) => {
    const text = answer?.find((item) => item.story_ref === story.story_id);
    const allowed = story.articles.filter((/** @type {any} */ article) => article.ai_mode === 'full');
    const usable = allowed.length > 0 ? allowed : story.articles;
    const english = usable.find((/** @type {any} */ article) => article.language === 'en');
    const urdu = usable.find((/** @type {any} */ article) => article.language === 'ur');
    const bySource = new Map([...story.articles].reverse().map((/** @type {any} */ article) => [article.source_name, article]));
    return {
      story_id: story.story_id,
      what_changed: story.previous ? text?.what_changed ?? null : null,
      content_en: text?.english ?? (english ? originalText(english) : null),
      content_ur: text?.urdu ?? (urdu ? originalText(urdu) : null),
      is_ai: Boolean(text),
      image_url: usable.find((/** @type {any} */ article) => article.image_url)?.image_url ?? null,
      published_at: new Date(Math.max(...story.articles.map((/** @type {any} */ article) => article.published_ms))).toISOString(),
      sources: [...bySource.values()].map((article) => ({ url: article.url, source_name: article.source_name, title: article.title })),
    };
  });
}

/**
 * Chooses "More headlines": sources that must not go to AI, fresh for this edition,
 * one line per event (auto-merged only when titles safely agree), nothing shown before.
 * Shows the publisher's own RSS summary unchanged (up to 300 chars) only when terms allow it.
 * @param {{ articles: any[], pairs: Array<{ a: number, b: number }>, shownBeforeMs: number, nowMs: number, slot?: string | null, settings: any }} input
 */
export function chooseHeadlines({ articles, pairs, shownBeforeMs, nowMs, slot = null, settings }) {
  const { auto } = splitPairs(articles, pairs, settings?.auto_merge_similarity ?? 0.78);
  const groups = groupByPairs(articles, auto)
    .filter((group) => group.every((article) => article.fetched_ms > shownBeforeMs))
    .filter((group) => {
      const newest = Math.max(...group.map((article) => article.published_ms));
      return isFreshEnough(newest, { nowMs, slot, importance: null, settings });
    });
  return rankGroups(groups, { nowMs, limit: settings.max_headlines, minPerRegion: 2, categoryWeights: settings.category_weights })
    .map((group) => [...group].sort((a, b) => b.trust_weight - a.trust_weight || b.published_ms - a.published_ms)[0])
    .map(({ source_name, title, url, language, snippet, show_summary }) => {
      const raw = show_summary && typeof snippet === 'string' ? snippet.trim() : '';
      const summary = raw && raw !== title.trim() ? truncate(raw, 300) : null;
      return { source: source_name, title, url, language, ...(summary ? { summary } : {}) };
    });
}
