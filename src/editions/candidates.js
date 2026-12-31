// Groups incoming articles into candidates for sorting, and turns sorting answers into stories.
import { canAutoMerge, groupByPairs } from '../matching/dedupe.js';
import { mayBeSameEvent } from '../matching/same-story.js';
import { countryById } from '../places/countries.js';
import { namesPakistan } from '../places/pakistan.js';
import { regionOfSource } from '../places/regions.js';
import { isFromAbroad, isVaguePlace, mainCountryOf } from '../places/story-place.js';
import {
  isGadgetNews,
  isLowPriorityTitle,
  isPicturePost,
  publisherOf,
  rankGroups,
} from './rank.js';

/**
 * Keeps only pairs whose titles are almost identical and agree in numbers and direction words.
 * @param {any[]} articles
 * @param {Array<{ a: number, b: number }>} pairs
 * @param {number} [minSimilarity]
 */
export function splitPairs(articles, pairs, minSimilarity = 0.78) {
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
 * @param {{ articles: any[], pairs: Array<{ a: number, b: number }>, nowMs: number,
 *   settings: any }} input
 */
export function chooseCandidates({ articles, pairs, nowMs, settings }) {
  const { auto, hints, byId } = splitPairs(
    articles,
    pairs,
    settings?.auto_merge_similarity ?? 0.78,
  );
  const groups = groupByPairs(articles, auto)
    .map((group) => ({
      fresh: group.filter((article) => article.story_id === null),
      linked:
        group
          .map((article) => article.story_id)
          .filter((id) => id !== null)
          .sort((a, b) => b - a)[0] ?? null,
    }))
    .filter(({ fresh }) => fresh.length > 0);

  const forAi = groups.filter(({ fresh }) => fresh.some((article) => article.ai_mode === 'full'));
  const linkedTo = new Map(forAi.map(({ fresh, linked }) => [fresh, linked]));
  const ranked = rankGroups(
    forAi.map(({ fresh }) => fresh),
    {
      nowMs,
      limit: settings.max_candidates,
      minPerRegion: settings.min_candidates_per_region,
      categoryWeights: settings.category_weights,
    },
  );

  const candidates = ranked.map((group) => {
    const allowed = group.filter((article) => article.ai_mode === 'full');
    const best = [...allowed].sort(
      (a, b) =>
        b.trust_weight - a.trust_weight || b.snippet.length - a.snippet.length || a.id - b.id,
    )[0];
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
    for (const [leftId, rightId] of [
      [a, b],
      [b, a],
    ]) {
      const candidate = fullToCandidate.get(leftId);
      const other = byId.get(rightId);
      if (!candidate || !other) continue;
      if (other.story_id !== null) {
        if (
          candidate.linked_story_id === null &&
          (candidate.hint_story_id === null || other.story_id > candidate.hint_story_id)
        ) {
          candidate.hint_story_id = other.story_id;
        }
      } else {
        const otherCandidate = fullToCandidate.get(rightId);
        if (otherCandidate && otherCandidate.id !== candidate.id)
          similarMap.get(candidate.id)?.add(otherCandidate.id);
      }
    }
  }
  for (const candidate of candidates) {
    candidate.similar_article_ids = [...(similarMap.get(candidate.id) ?? [])].sort((x, y) => x - y);
  }

  return { candidates };
}

const MAX_GADGET_IMPORTANCE = 3;

const MAX_PICTURE_IMPORTANCE = 2;

/**
 * The place of a title that names other countries and nothing of Pakistan.
 * @param {string} title
 */
const placeAbroad = (title) => {
  const country = countryById(mainCountryOf(title));
  return { country: country?.name ?? null, world_region: country?.region ?? null };
};

/** The place and subject of a story that Gemini did not sort. @param {any} candidate */
const guessPlace = (candidate) => {
  const isPakistan = candidate.region === 'pakistan' && candidate.category_hint !== 'world';
  if (isPakistan && isFromAbroad(candidate.title))
    return {
      ...placeAbroad(candidate.title),
      topic: 'other',
      ...(candidate.category_hint === 'pakistan' ? { category: 'world' } : {}),
    };
  return {
    country: isPakistan ? 'Pakistan' : null,
    world_region: isPakistan ? 'south-asia' : regionOfSource(candidate.region),
    topic: 'other',
  };
};

/**
 * A report about another event does not become part of a story only because Gemini says so. It
 * becomes a story of its own.
 * @param {any} story
 * @param {(id: number) => string} textOf
 * @param {string | undefined} known The headline of the existing story.
 */
function splitEvents(story, textOf, known) {
  const [first, ...others] = story.article_ids;
  const isOther = (/** @type {number} */ id) =>
    !mayBeSameEvent(textOf(first), textOf(id)) &&
    !story.article_ids.some(
      (/** @type {number} */ member) => member !== id && mayBeSameEvent(textOf(member), textOf(id)),
    );
  const apart = others.filter(isOther);
  const own = story.article_ids.filter((/** @type {number} */ id) => !apart.includes(id));
  const isDevelopment =
    story.status === 'development' &&
    (known === undefined ||
      own.some((/** @type {number} */ id) => mayBeSameEvent(known, textOf(id))));
  const main = {
    ...story,
    article_ids: own,
    ...(story.status === 'development' && !isDevelopment
      ? { status: 'new', existing_story_id: null }
      : {}),
  };
  return [
    main,
    ...apart.map((/** @type {number} */ id) => ({
      ...story,
      article_ids: [id],
      status: 'new',
      existing_story_id: null,
    })),
  ];
}

/**
 * Gemini sometimes puts news from abroad into Pakistan because a Pakistani publisher reports it.
 * The titles show it.
 * @param {any} story
 * @param {any[]} articles
 */
function checkSection(story, articles) {
  const isAbroad =
    story.category === 'pakistan' &&
    articles.every(
      (article) => isFromAbroad(article.title) && !namesPakistan(article.snippet ?? ''),
    );
  if (isAbroad) return { ...story, category: 'world', ...placeAbroad(articles[0].title) };
  return isVaguePlace(story.country) ? { ...story, country: null } : story;
}

/**
 * Turns the sorting answer into rows. Without an answer every candidate becomes its own story,
 * using only auto-merged links as repeats and scoring low-priority list/trivia titles as weak.
 * Restricted (headline_only) articles are never attached to a repeat.
 * @param {any[]} candidates
 * @param {any[] | null} answer
 * @param {Array<{ id: number, headline: string }>} [recentStories]
 */
export function sortedStories(candidates, answer, recentStories = []) {
  const headlineOf = new Map(recentStories.map(({ id, headline }) => [id, headline]));
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const textOf = (/** @type {number} */ id) =>
    `${byId.get(id).title}\n${byId.get(id).snippet ?? ''}`;
  const stories =
    answer?.flatMap((story) =>
      splitEvents(story, textOf, headlineOf.get(story.existing_story_id)),
    ) ??
    candidates.map((candidate) => ({
      article_ids: [candidate.id],
      existing_story_id: candidate.linked_story_id,
      category: candidate.category_hint,
      importance: isLowPriorityTitle(candidate.title) ? 2 : Math.min(8, 4 + candidate.source_count),
      status: candidate.linked_story_id === null ? 'new' : 'repeat',
      ...guessPlace(candidate),
    }));
  return stories.map((story) => {
    const members = story.article_ids.map((/** @type {number} */ id) => byId.get(id));
    const titles = members.map((/** @type {any} */ candidate) => candidate.title);
    const limits = [
      titles.every(isGadgetNews) ? MAX_GADGET_IMPORTANCE : 10,
      members.every((/** @type {any} */ candidate) =>
        isPicturePost(candidate.title, candidate.snippet),
      )
        ? MAX_PICTURE_IMPORTANCE
        : 10,
    ];
    return {
      ...(answer ? checkSection(story, members) : story),
      importance: Math.min(story.importance, ...limits),
      headline: titles[0],
      article_ids: story.article_ids.flatMap((/** @type {number} */ id) => {
        const candidate = byId.get(id);
        return story.status === 'repeat' && candidate.full_article_ids
          ? candidate.full_article_ids
          : candidate.article_ids;
      }),
    };
  });
}
