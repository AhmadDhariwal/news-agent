// The decisions of the AI Editor that do not need AI, and the fallback when AI is not available.
import { groupByPairs } from './dedupe.js';
import { balanceStories, rankGroups } from './rank.js';

/**
 * Groups new articles. A group with an article that may go to AI becomes a candidate.
 * Other groups stay plain headlines, or join the story they belong to.
 * @param {{ articles: any[], pairs: Array<{ a: number, b: number }>, nowMs: number, settings: any }} input
 */
export function chooseCandidates({ articles, pairs, nowMs, settings }) {
  const groups = groupByPairs(articles, pairs).map((group) => ({
    fresh: group.filter((article) => article.story_id === null),
    linked: group.map((article) => article.story_id).filter((id) => id !== null).sort((a, b) => b - a)[0] ?? null,
  })).filter(({ fresh }) => fresh.length > 0);

  const forAi = groups.filter(({ fresh }) => fresh.some((article) => article.ai_mode === 'full'));
  const linkedTo = new Map(forAi.map(({ fresh, linked }) => [fresh, linked]));
  const ranked = rankGroups(forAi.map(({ fresh }) => fresh), {
    nowMs, limit: settings.max_candidates, minPerRegion: settings.min_candidates_per_region, categoryWeights: settings.category_weights,
  });
  return {
    candidates: ranked.map((group) => {
      const allowed = group.filter((article) => article.ai_mode === 'full');
      const best = allowed.sort((a, b) => b.trust_weight - a.trust_weight || b.snippet.length - a.snippet.length)[0];
      return {
        ...best,
        linked_story_id: linkedTo.get(group) ?? null,
        article_ids: group.map((article) => article.id),
        source_count: new Set(group.map((article) => article.source_id)).size,
      };
    }),
    repeats: groups.filter((group) => !forAi.includes(group) && group.linked !== null)
      .map(({ fresh, linked }) => ({ article_ids: fresh.map((article) => article.id), existing_story_id: linked, status: 'repeat' })),
  };
}

/**
 * Turns the sorting answer into rows. Without an answer every candidate becomes its own story.
 * @param {any[]} candidates
 * @param {any[] | null} answer
 */
export function sortedStories(candidates, answer) {
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const stories = answer ?? candidates.map((candidate) => ({
    article_ids: [candidate.id],
    existing_story_id: candidate.linked_story_id,
    category: candidate.category_hint,
    importance: Math.min(8, 4 + candidate.source_count),
    status: candidate.linked_story_id === null ? 'new' : 'repeat',
  }));
  return stories.map((story) => ({
    ...story,
    headline: byId.get(story.article_ids[0]).title,
    article_ids: story.article_ids.flatMap((/** @type {number} */ id) => byId.get(id).article_ids),
  }));
}

/**
 * Picks the stories that need text, so that finished and new stories together fill one edition.
 * @param {{ waiting: any[], ready: any[], settings: any }} input
 */
export function chooseStoriesToWrite({ waiting, ready, settings }) {
  const all = [...ready.map((story) => ({ ...story, isReady: true })), ...waiting];
  return balanceStories(all, { limit: settings.max_stories, maxPerCategory: settings.max_stories_per_category })
    .filter((story) => !story.isReady);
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
 * Chooses "More headlines": sources that must not go to AI, one line per event, nothing shown before.
 * @param {{ articles: any[], pairs: Array<{ a: number, b: number }>, shownBeforeMs: number, nowMs: number, settings: any }} input
 */
export function chooseHeadlines({ articles, pairs, shownBeforeMs, nowMs, settings }) {
  const groups = groupByPairs(articles, pairs)
    .filter((group) => group.every((article) => article.fetched_ms > shownBeforeMs));
  return rankGroups(groups, { nowMs, limit: settings.max_headlines, minPerRegion: 2, categoryWeights: settings.category_weights })
    .map((group) => [...group].sort((a, b) => b.trust_weight - a.trust_weight)[0])
    .map(({ source_name, title, url, language }) => ({ source: source_name, title, url, language }));
}
