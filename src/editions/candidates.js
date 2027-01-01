// Groups incoming articles into candidates for sorting, and turns sorting answers into stories.
import { canAutoMerge, groupByPairs } from '../matching/dedupe.js';
import { isPartyStatement } from '../ai/government-claims.js';
import { isClearlyApart, mayBeSameEvent } from '../matching/same-story.js';
import { countryById } from '../places/countries.js';
import { kashmirNameIn, namesPakistan } from '../places/pakistan.js';
import { regionOfSource } from '../places/regions.js';
import { isFromAbroad, isVaguePlace, mainCountryOf } from '../places/story-place.js';
import {
  isGadgetNews,
  isLowPriorityTitle,
  isPicturePost,
  isPrivateSuicide,
  isRoundUp,
  publisherOf,
  rankGroups,
} from './rank.js';

// Keeps only pairs whose titles are almost identical and agree in numbers and direction words.
export function splitPairs(articles, pairs, minSimilarity = 0.78) {
  const byId = new Map(articles.map((article) => [article.id, article]));
  const auto = [];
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

// Groups new articles only when titles can safely auto-merge. Other similar pairs stay separate
// and are passed to Gemini as hints. Restricted (headline_only) articles are never hidden.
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
    .filter(({ fresh }) => fresh.length > 0 && !fresh.every(isPartyStatement));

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
      similar_article_ids: [],
      article_ids: group.map((article) => article.id),
      full_article_ids: allowed.map((article) => article.id),
      source_count: new Set(group.map(publisherOf)).size,
    };
  });

  const fullToCandidate = new Map();
  for (const candidate of candidates) {
    for (const id of candidate.full_article_ids) fullToCandidate.set(id, candidate);
  }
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
        const canSetHint =
          candidate.linked_story_id === null &&
          (candidate.hint_story_id === null || other.story_id > candidate.hint_story_id);
        if (canSetHint) candidate.hint_story_id = other.story_id;
      } else {
        const otherCandidate = fullToCandidate.get(rightId);
        if (otherCandidate && otherCandidate.id !== candidate.id) {
          similarMap.get(candidate.id)?.add(otherCandidate.id);
        }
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
const MAX_ROUND_UP_IMPORTANCE = 2;

// The place of a title that names other countries and nothing of Pakistan.
const placeAbroad = (title) => {
  const kashmir = kashmirNameIn(title);
  if (kashmir) return { country: kashmir, world_region: 'south-asia' };
  const country = countryById(mainCountryOf(title));
  return { country: country?.name ?? null, world_region: country?.region ?? null };
};

// The place and subject of a story that Gemini did not sort.
function guessPlace(candidate) {
  const isPakistan = candidate.region === 'pakistan' && candidate.category_hint !== 'world';
  if (isPakistan && isFromAbroad(candidate.title)) {
    const place = { ...placeAbroad(candidate.title), topic: 'other' };
    if (candidate.category_hint === 'pakistan') place.category = 'world';
    return place;
  }
  if (isPakistan) {
    return { country: 'Pakistan', world_region: 'south-asia', topic: 'other' };
  }
  return { country: null, world_region: regionOfSource(candidate.region), topic: 'other' };
}

// Reports that Gemini put together although they clearly tell different events, such as operations
// in Noshki and in Khyber Pakhtunkhwa, or a round-up with a real report, become groups of their own.
function splitApart(story, byId, textOf, known) {
  const groups = [];
  for (const id of story.article_ids) {
    const isRound = isRoundUp(byId.get(id).title);
    const group = groups.find(
      (ids) =>
        isRoundUp(byId.get(ids[0]).title) === isRound &&
        ids.every((other) => !isClearlyApart(textOf(other), textOf(id))),
    );
    if (group) group.push(id);
    else groups.push([id]);
  }
  // The group that fits the known story stays with it.
  const fits = (ids) =>
    known !== undefined &&
    !isRoundUp(byId.get(ids[0]).title) &&
    ids.every((id) => !isClearlyApart(known, textOf(id)));
  const main = groups.find(fits);
  return groups.map((article_ids) => {
    if (story.status === 'new' || known === undefined || article_ids === main)
      return { ...story, article_ids };
    return { ...story, article_ids, status: 'new', existing_story_id: null };
  });
}

// A report about another event does not become part of a story only because Gemini says so.
// It becomes a story of its own. `known` is the headline of the existing story.
function splitEvents(story, textOf, known) {
  // Reports that are connected with each other. Two weddings and two reports about a stampede are
  // two groups, although each report has a partner.
  const groups = [];
  for (const id of story.article_ids) {
    const linked = groups.filter((ids) =>
      ids.some((other) => mayBeSameEvent(textOf(other), textOf(id))),
    );
    const joined = [...linked.flat(), id];
    for (const group of linked) groups.splice(groups.indexOf(group), 1);
    groups.push(joined);
  }
  const inOrder = groups
    .map((ids) => story.article_ids.filter((id) => ids.includes(id)))
    .sort((a, b) => story.article_ids.indexOf(a[0]) - story.article_ids.indexOf(b[0]));
  const [own, ...apart] = inOrder;
  const isDevelopment =
    story.status === 'development' &&
    (known === undefined || own.some((id) => mayBeSameEvent(known, textOf(id))));
  const main = { ...story, article_ids: own };
  if (story.status === 'development' && !isDevelopment) {
    main.status = 'new';
    main.existing_story_id = null;
  }
  const separated = apart.map((article_ids) => ({
    ...story,
    article_ids,
    status: 'new',
    existing_story_id: null,
  }));
  return [main, ...separated];
}

// Gemini sometimes puts news from abroad into Pakistan because a Pakistani publisher reports it.
// The titles show it.
function checkSection(story, articles) {
  const isAbroad =
    story.category === 'pakistan' &&
    articles.every(
      (article) => isFromAbroad(article.title) && !namesPakistan(article.snippet ?? ''),
    );
  if (isAbroad) return { ...story, category: 'world', ...placeAbroad(articles[0].title) };
  if (isVaguePlace(story.country)) return { ...story, country: null };
  return story;
}

// Turns the sorting answer into rows. Without an answer every candidate becomes its own story,
// using only auto-merged links as repeats and scoring low-priority list/trivia titles as weak.
// Restricted (headline_only) articles are never attached to a repeat.
export function sortedStories(candidates, answer, recentStories = []) {
  const headlineOf = new Map(recentStories.map(({ id, headline }) => [id, headline]));
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const textOf = (id) => `${byId.get(id).title}\n${byId.get(id).snippet ?? ''}`;

  let stories;
  if (answer) {
    stories = answer.flatMap((story) => {
      const known = headlineOf.get(story.existing_story_id);
      return splitApart(story, byId, textOf, known).flatMap((part) =>
        splitEvents(part, textOf, headlineOf.get(part.existing_story_id)),
      );
    });
  } else {
    stories = candidates.map((candidate) => {
      let importance = Math.min(8, 4 + candidate.source_count);
      if (isLowPriorityTitle(candidate.title)) importance = 2;

      let status = 'repeat';
      if (candidate.linked_story_id === null) status = 'new';

      return {
        article_ids: [candidate.id],
        existing_story_id: candidate.linked_story_id,
        category: candidate.category_hint,
        importance,
        status,
        ...guessPlace(candidate),
      };
    });
  }

  return stories.map((story) => {
    const members = story.article_ids.map((id) => byId.get(id));
    const titles = members.map((candidate) => candidate.title);

    let importance = Math.min(story.importance, 10);
    if (titles.every(isGadgetNews)) {
      importance = Math.min(importance, MAX_GADGET_IMPORTANCE);
    }
    if (members.every((candidate) => isPicturePost(candidate.title, candidate.snippet))) {
      importance = Math.min(importance, MAX_PICTURE_IMPORTANCE);
    }
    if (
      titles.every(isRoundUp) ||
      members.every((candidate) => isPrivateSuicide(candidate.title, candidate.snippet))
    ) {
      importance = Math.min(importance, MAX_ROUND_UP_IMPORTANCE);
    }

    let base = story;
    if (answer) base = checkSection(story, members);

    const articleIds = story.article_ids.flatMap((id) => {
      const candidate = byId.get(id);
      if (story.status === 'repeat' && candidate.full_article_ids) {
        return candidate.full_article_ids;
      }
      return candidate.article_ids;
    });

    return {
      ...base,
      importance,
      headline: titles[0],
      article_ids: articleIds,
    };
  });
}
