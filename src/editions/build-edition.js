// Builds the final list of stories and headlines for one edition.
import { groupByPairs } from '../matching/dedupe.js';
import { findCoveredHeadlines, matchHeadlines, removeRepeatedEvents } from '../matching/match.js';
import { createStoryComparer } from '../matching/same-story.js';
import { placeOfStory } from '../places/story-place.js';
import { wholeSentences } from '../text/check-text.js';
import { splitPairs } from './candidates.js';
import { planEdition } from './edition-plan.js';
import {
  isFreshEnough,
  isLowPriorityTitle,
  isPicturePost,
  publisherOf,
  rankGroups,
  scoreStory,
} from './rank.js';
import { majorCount } from './texts.js';

const MAX_READ_ALSO = 3;

/**
 * Of two stories about one event: the explained one, then one that updates a known story, then the
 * more important one.
 * @param {any} a
 * @param {any} b
 * @param {number} nowMs
 */
const isBetter = (a, b, nowMs) =>
  (Number(a.is_ai !== false) - Number(b.is_ai !== false) ||
    Number(Boolean(a.was_sent)) - Number(Boolean(b.was_sent)) ||
    scoreStory(a, nowMs) * (1 + (a.major_count ?? 0) / 20) -
      scoreStory(b, nowMs) * (1 + (b.major_count ?? 0) / 20) ||
    b.story_id - a.story_id) > 0;

/** The better story gets the links of the other one. @param {any} keep @param {any} drop */
function takeLinks(keep, drop) {
  const known = new Set(keep.sources?.map((/** @type {any} */ source) => source.url));
  keep.sources = [
    ...(keep.sources ?? []),
    ...(drop.sources ?? []).filter((/** @type {any} */ source) => !known.has(source.url)),
  ];
  keep.coverage = [...(keep.coverage ?? []), ...(drop.coverage ?? [])];
  keep.restricted = [
    ...keep.restricted,
    ...drop.restricted.filter(
      (/** @type {any} */ headline) =>
        !keep.restricted.some((/** @type {any} */ own) => own.id === headline.id),
    ),
  ];
  keep.major_count = majorCount(keep, keep.restricted);
  keep.importance = Math.max(keep.importance, drop.importance);
  keep.image_url ??= drop.image_url;
  keep.repeats = [
    ...(keep.repeats ?? []),
    ...(drop.repeats ?? []),
    { story_id: drop.story_id, sources: drop.sources ?? [] },
  ];
}

/**
 * Plans the email until no two of its stories, in any section or language, report the same event.
 * @param {any[]} stories @param {any} options
 */
function planWithoutRepeats(stories, options) {
  const { isSame, isSameSubject } = createStoryComparer(stories);
  /** @type {any[]} */
  const repeated = [];
  for (;;) {
    const plan = planEdition(
      stories.filter((story) => !repeated.includes(story)),
      { ...options, isSameSubject },
    );
    const found = repeated.length;
    for (const [index, story] of plan.chosen.entries()) {
      for (const other of plan.chosen.slice(index + 1)) {
        if (repeated.includes(story) || repeated.includes(other) || !isSame(story, other)) continue;
        const [keep, drop] = isBetter(other, story, options.nowMs)
          ? [other, story]
          : [story, other];
        takeLinks(keep, drop);
        repeated.push(drop);
      }
    }
    if (repeated.length === found)
      return {
        chosen: plan.chosen,
        left_out: [
          ...plan.left_out,
          ...repeated.map((story) => ({ story, reason: 'the same event as another story' })),
        ],
      };
  }
}

/**
 * Chooses the stories of the email and gives them "Read also" links to restricted reports about the
 * same event.
 * @param {{ stories: any[], headlines: any[], nowMs: number, slot?: string | null, settings: any }}
 *   input headlines: restricted articles.
 */
export function buildEdition({ stories, headlines, nowMs, slot = null, settings }) {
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
    story.restricted = [...attached, ...(matches.get(story) ?? [])];
    story.major_count = majorCount(story, story.restricted);
  }
  const { chosen, left_out } = planWithoutRepeats(prepared, { settings, nowMs, slot });
  for (const story of chosen) {
    /** @type {Map<string, any>} */
    const byPublisher = new Map();
    for (const headline of [...story.restricted].sort(
      (a, b) => b.trust_weight - a.trust_weight || b.published_ms - a.published_ms,
    )) {
      if (!byPublisher.has(publisherOf(headline)))
        byPublisher.set(publisherOf(headline), {
          name: headline.source_name,
          title: headline.title,
          url: headline.url,
          label: headline.ownership ?? null,
        });
    }
    story.read_also = [...byPublisher.values()].slice(0, MAX_READ_ALSO);
  }
  // A headline about a story that did not fit can still be shown as a headline. One the reader
  // already knows cannot.
  const seen = [
    ...chosen,
    ...left_out.filter(({ story }) => story.was_sent).map(({ story }) => story),
  ];
  const usedIds = new Set(
    seen.flatMap((story) => story.restricted.map((/** @type {any} */ headline) => headline.id)),
  );
  return { chosen, left_out, used_headline_ids: [...usedIds] };
}

/**
 * Chooses "More headlines": sources that must not go to AI, fresh for this edition, one line per
 * event, nothing that was shown before or that is about a story of this email, in English or Urdu.
 * Shows the publisher's own RSS summary unchanged (up to 300 chars) only when terms allow it.
 * @param {{ articles: any[], pairs: Array<{ a: number, b: number }>, shownBeforeMs: number,
 *   nowMs: number, slot?: string | null, settings: any, usedIds?: number[], knownTitles?: string[],
 *   stories?: any[] }} input
 */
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
            isLowPriorityTitle(article.title) || isPicturePost(article.title, article.snippet),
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
  return rankGroups(
    best.map((article) => [article]),
    {
      nowMs,
      limit: settings.max_headlines,
      minPerRegion: 2,
      categoryWeights: settings.category_weights,
    },
  ).map(([{ source_name, title, url, language, snippet, show_summary }]) => {
    const raw = show_summary && typeof snippet === 'string' ? snippet.trim() : '';
    const summary = raw && raw !== title.trim() ? wholeSentences(raw, 300) || null : null;
    return { source: source_name, title, url, language, ...(summary ? { summary } : {}) };
  });
}
