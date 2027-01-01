// Builds the final list of stories and headlines for one edition.
import { groupByPairs } from '../matching/dedupe.js';
import { findCoveredHeadlines, matchHeadlines, removeRepeatedEvents } from '../matching/match.js';
import { createStoryComparer, isClearlyApart } from '../matching/same-story.js';
import { deathCounts } from '../ai/writing-deaths.js';
import { isTotalWith } from '../places/operation-place.js';
import { placeOfStory } from '../places/story-place.js';
import { wholeSentences } from '../text/check-text.js';
import { splitPairs } from './candidates.js';
import { planEdition } from './edition-plan.js';
import {
  isFreshEnough,
  isLowPriorityTitle,
  isPicturePost,
  isPrivateSuicide,
  isRoundUp,
  publishedMsOf,
  publisherOf,
  rankGroups,
  scoreStory,
} from './rank.js';
import { majorCount } from './texts.js';

const MAX_READ_ALSO = 3;
const MAX_TOTAL_MS = 24 * 3600000;

// The headline and the short version, in the language of a link when the story has it.
const reportOf = (story, language = 'en') => {
  const [first, second] =
    language === 'ur' ? [story.content_ur, story.content_en] : [story.content_en, story.content_ur];
  const content = first ?? second;
  return `${content?.headline ?? ''}\n${content?.what_happened ?? ''}`;
};

// A link is saved with a story before its text is written, so it is checked again with the finished
// text. Nothing is deleted in the database.
const fittingLinks = (story, headlines) =>
  headlines.filter(({ title, language }) => !isClearlyApart(reportOf(story, language), title));

// The deaths of this story are in the email already: it only adds up operations in several provinces.
const isOnlyTotal = (story, chosen) =>
  deathCounts(reportOf(story)).length > 0 &&
  chosen.some(
    (other) =>
      Math.abs(publishedMsOf(other) - publishedMsOf(story)) <= MAX_TOTAL_MS &&
      isTotalWith(reportOf(story), reportOf(other)),
  );

// Of two stories about one event, prefer the explained one, then an update to a known story,
// then the higher-scoring one.
function isBetter(a, b, nowMs) {
  const aHasAi = a.is_ai !== false;
  const bHasAi = b.is_ai !== false;
  if (aHasAi !== bHasAi) return aHasAi;

  const aWasSent = Boolean(a.was_sent);
  const bWasSent = Boolean(b.was_sent);
  if (aWasSent !== bWasSent) return aWasSent;

  const aScore = scoreStory(a, nowMs) * (1 + (a.major_count ?? 0) / 20);
  const bScore = scoreStory(b, nowMs) * (1 + (b.major_count ?? 0) / 20);
  const scoreDiff = aScore - bScore;
  if (scoreDiff) return scoreDiff > 0;

  return b.story_id - a.story_id > 0;
}

// The better story gets the links of the other one.
function takeLinks(keep, drop) {
  const known = new Set(keep.sources?.map((source) => source.url));
  const extraSources = (drop.sources ?? []).filter((source) => !known.has(source.url));
  keep.sources = [...(keep.sources ?? []), ...extraSources];
  keep.coverage = [...(keep.coverage ?? []), ...(drop.coverage ?? [])];
  const extraRestricted = drop.restricted.filter(
    (headline) => !keep.restricted.some((own) => own.id === headline.id),
  );
  keep.restricted = [...keep.restricted, ...extraRestricted];
  keep.major_count = majorCount(keep, keep.restricted);
  keep.importance = Math.max(keep.importance, drop.importance);
  keep.image_url ??= drop.image_url;
  keep.repeats = [
    ...(keep.repeats ?? []),
    ...(drop.repeats ?? []),
    { story_id: drop.story_id, sources: drop.sources ?? [] },
  ];
}

// Plans the email until no two stories, in any section or language, report the same event, and none
// is only the total of others.
function planWithoutRepeats(stories, options) {
  const { isSame, isSameSubject } = createStoryComparer(stories);
  const repeated = [];
  const totals = [];
  for (;;) {
    const plan = planEdition(
      stories.filter((story) => !repeated.includes(story) && !totals.includes(story)),
      { ...options, isSame, isSameSubject },
    );
    const onlyTotals = plan.chosen.filter((story) => isOnlyTotal(story, plan.chosen));
    if (onlyTotals.length > 0) {
      totals.push(...onlyTotals);
      continue;
    }
    const found = repeated.length;
    for (const [index, story] of plan.chosen.entries()) {
      for (const other of plan.chosen.slice(index + 1)) {
        if (repeated.includes(story) || repeated.includes(other) || !isSame(story, other)) continue;
        let keep = story;
        let drop = other;
        if (isBetter(other, story, options.nowMs)) {
          keep = other;
          drop = story;
        }
        takeLinks(keep, drop);
        repeated.push(drop);
      }
    }
    if (repeated.length === found) {
      return {
        chosen: plan.chosen,
        left_out: [
          ...plan.left_out,
          ...repeated.map((story) => ({ story, reason: 'the same event as another story' })),
          ...totals.map((story) => ({ story, reason: 'only a total of other stories' })),
        ],
      };
    }
  }
}

// Chooses the stories of the email and gives them "Read also" links to restricted reports about the
// same event. `headlines` are the restricted articles.
export function buildEdition({
  stories,
  headlines: all,
  nowMs,
  slot = null,
  settings,
  lastLead = null,
}) {
  // A round-up is never a source of a story, also not under "Read also".
  const headlines = all.filter((headline) => !isRoundUp(headline.title));
  const recent = headlines.filter((headline) => !headline.story_id);
  // The last check of the section, before the stories are chosen, so a free place goes to another
  // story of that section.
  const prepared = stories.map((story) => ({
    ...story,
    ...placeOfStory(story),
    headline: (story.content_en ?? story.content_ur)?.headline,
  }));
  const matches = matchHeadlines(prepared, recent);
  for (const story of prepared) {
    const attached = headlines.filter(
      (headline) => headline.story_id && headline.story_id === story.story_id,
    );
    story.restricted = fittingLinks(story, [...attached, ...(matches.get(story) ?? [])]);
    story.major_count = majorCount(story, story.restricted);
  }
  const { chosen, left_out } = planWithoutRepeats(prepared, { settings, nowMs, slot, lastLead });
  for (const story of chosen) {
    const byPublisher = new Map();
    // The links of a joined story are checked with the text of this one too.
    const sorted = fittingLinks(story, story.restricted).sort(
      (a, b) => b.trust_weight - a.trust_weight || b.published_ms - a.published_ms,
    );
    for (const headline of sorted) {
      const publisher = publisherOf(headline);
      if (!byPublisher.has(publisher)) {
        byPublisher.set(publisher, {
          name: headline.source_name,
          title: headline.title,
          url: headline.url,
          label: headline.ownership ?? null,
        });
      }
    }
    story.read_also = [...byPublisher.values()].slice(0, MAX_READ_ALSO);
  }
  // A headline about a story that did not fit can still be shown as a headline. One the reader
  // already knows cannot.
  const seen = [
    ...chosen,
    ...left_out.filter(({ story }) => story.was_sent).map(({ story }) => story),
  ];
  const usedIds = new Set(seen.flatMap((story) => story.restricted.map((headline) => headline.id)));
  return { chosen, left_out, used_headline_ids: [...usedIds] };
}

// Chooses "More headlines": sources that must not go to AI, fresh for this edition, one line per
// event, nothing shown before or about a story in this email, in English or Urdu.
// Shows the publisher's own RSS summary unchanged (up to 300 chars) only when terms allow it.
export function chooseHeadlines({
  articles,
  pairs,
  shownBeforeMs,
  nowMs,
  slot = null,
  settings,
  usedIds = [],
  knownTitles = [],
  stories = [],
}) {
  const covered = findCoveredHeadlines(stories, articles);
  const { auto } = splitPairs(articles, pairs, settings?.auto_merge_similarity ?? 0.78);
  const groups = groupByPairs(articles, auto)
    .filter(
      (group) =>
        !group.every(
          (article) =>
            isLowPriorityTitle(article.title) ||
            isPicturePost(article.title, article.snippet) ||
            isPrivateSuicide(article.title, article.snippet),
        ),
    )
    .filter((group) =>
      group.every(
        (article) =>
          article.fetched_ms > shownBeforeMs &&
          !article.story_id &&
          !usedIds.includes(article.id) &&
          !covered.has(article.id),
      ),
    )
    .filter((group) => {
      const newest = Math.max(...group.map((article) => article.published_ms));
      return isFreshEnough(newest, { nowMs, slot, importance: null, settings });
    });
  const ranked = rankGroups(groups, {
    nowMs,
    limit: groups.length,
    minPerRegion: 2,
    categoryWeights: settings.category_weights,
  });
  // Every region keeps its two best lines, and repeated events are removed before the list is cut.
  const best = removeRepeatedEvents(
    ranked.map(
      (group) =>
        [...group].sort(
          (a, b) => b.trust_weight - a.trust_weight || b.published_ms - a.published_ms,
        )[0],
    ),
    knownTitles,
  );
  const selected = rankGroups(
    best.map((article) => [article]),
    {
      nowMs,
      limit: settings.max_headlines,
      minPerRegion: 2,
      categoryWeights: settings.category_weights,
    },
  );
  return selected.map(([{ source_name, title, url, language, snippet, show_summary }]) => {
    const item = { source: source_name, title, url, language };
    if (show_summary && typeof snippet === 'string') {
      const raw = snippet.trim();
      if (raw && raw !== title.trim()) {
        const summary = wholeSentences(raw, 300);
        if (summary) item.summary = summary;
      }
    }
    return item;
  });
}
