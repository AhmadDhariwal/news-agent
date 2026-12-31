// Decides which stories are in an email, in which section, and why the others are left out.
import {
  coverageFactor,
  isFreshEnough,
  isPicturePost,
  isReactionTitle,
  publishedMsOf,
  publisherOf,
  scoreStory,
} from './rank.js';

const DEFAULT_SECTIONS = {
  pakistan: { min: 8, max: 10 },
  world: { min: 8, max: 10 },
  business: { min: 2, max: 4 },
  technology: { min: 2, max: 4 },
  sport: { min: 2, max: 4 },
  entertainment: { min: 2, max: 4 },
};
const LEAD_CATEGORIES = ['pakistan', 'world', 'business'];
const MAX_PER_EVENT = 2;
const MAX_PER_SUBJECT = 2;

/**
 * The publishers of a story that no major publisher reports. A story without AI counts only for the
 * one article it shows.
 * @param {any} story @returns {string[]}
 */
export function smallPublishersOf(story) {
  const all =
    story.articles?.filter((/** @type {any} */ article) => article.ai_mode === 'full') ??
    story.coverage ??
    [];
  const shown =
    story.is_ai === false
      ? all.filter((/** @type {any} */ article) =>
          story.sources?.some((/** @type {any} */ source) => source.name === article.name),
        )
      : [];
  const used = shown.length > 0 ? shown : all;
  return used.some((/** @type {any} */ article) => article.is_major)
    ? []
    : [...new Set(/** @type {string[]} */ (used.map(publisherOf)))];
}

/**
 * An event, not a comment about one. Gemini says it when it writes the story. Clear titles are also
 * checked here.
 * @param {any} story
 */
const isEvent = (story) =>
  (story.content_en?.kind ?? 'event') === 'event' &&
  !isReactionTitle(story.content_en?.headline ?? story.headline);

/** A story that has an accepted AI text, or can still get one. @param {any} story */
const canBeExplained = (story) => story.is_waiting || story.is_ai !== false;

/** @param {any} story */
const idOf = (story) => story.story_id ?? story.id;

/**
 * @template {{ category: string, importance: number, major_count?: number, world_region?: string |
 *   null, country?: string | null, topic?: string | null, event_id?: number | null,
 *   was_sent?: boolean, what_changed?: string | null, is_waiting?: boolean }} T
 * @param {T[]} stories
 * @param {{ settings: any, nowMs: number, slot?: string | null, isSameSubject?: (a: T,
 *   b: T) => boolean }} options isSameSubject: two stories about one larger subject, in any
 *   section.
 * @returns {{ chosen: T[], left_out: Array<{ story: T, reason: string }> }} chosen: in the order of
 *   the email, the lead first.
 */
export function planEdition(
  stories,
  { settings, nowMs, slot = null, isSameSubject = () => false },
) {
  const limit = settings.max_stories;
  const sections = settings.sections ?? DEFAULT_SECTIONS;
  /** @type {Map<T, string>} */
  const reasons = new Map();
  const score = new Map(
    stories.map((story) => [
      story,
      scoreStory(story, nowMs) * coverageFactor(story.major_count ?? 0),
    ]),
  );
  const ranked = [...stories]
    .sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0) || b.importance - a.importance)
    .filter((story) => {
      if (
        isPicturePost(
          story.content_en?.headline ?? story.content_ur?.headline ?? story.headline,
          (story.content_en ?? story.content_ur)?.what_happened,
        )
      )
        reasons.set(story, 'only a picture');
      else if (story.importance < (settings.min_importance ?? 4))
        reasons.set(story, 'not important enough');
      else if (
        !isFreshEnough(publishedMsOf(story), {
          nowMs,
          slot,
          importance: story.importance,
          settings,
        })
      )
        reasons.set(story, 'too old');
      // The reader already has this story, and nothing new can be named.
      else if (story.was_sent && !story.is_waiting && !story.what_changed)
        reasons.set(story, 'nothing new since the last email');
      return !reasons.has(story);
    });

  /** @type {T[]} */
  const chosen = [];
  const inSection = (/** @type {string} */ category) =>
    chosen.slice(1).filter((story) => story.category === category);
  const count = (/** @type {(story: T) => boolean} */ test) => chosen.filter(test).length;

  /**
   * @param {T} story
   * @param {'min' | 'max'} bound
   * @param {boolean} isStrict With the soft limit per subject.
   */
  const obstacle = (story, bound, isStrict) => {
    const section = sections[story.category] ?? { min: 2, max: 4 };
    if (inSection(story.category).length >= section[bound]) return 'section is full';
    if (story.event_id && count((other) => other.event_id === story.event_id) >= MAX_PER_EVENT)
      return 'enough stories about this event';
    if (count((other) => isSameSubject(other, story)) >= MAX_PER_SUBJECT)
      return 'enough stories about this subject';
    if (story.category === 'world') {
      // A story sorted by the version before December 2026 has no region. An unknown region has no
      // limit.
      if (
        story.world_region &&
        count((other) => other.category === 'world' && other.world_region === story.world_region) >=
          (settings.max_world_per_region ?? 4)
      )
        return 'enough stories from this region';
      if (
        story.country &&
        story.country !== 'International' &&
        count((other) => other.category === 'world' && other.country === story.country) >=
          (settings.max_world_per_country ?? 3)
      )
        return 'enough stories from this country';
    }
    for (const publisher of smallPublishersOf(story)) {
      const own = chosen.filter((other) => smallPublishersOf(other).includes(publisher));
      const sectionLimit =
        settings.max_per_small_publisher_in_section?.[story.category] ?? Infinity;
      if (
        own.length >= (settings.max_per_small_publisher ?? 4) ||
        own.filter((other) => other.category === story.category).length >= sectionLimit
      )
        return 'enough stories from this website';
    }
    if (
      isStrict &&
      story.category === 'pakistan' &&
      inSection('pakistan').filter((other) => other.topic === story.topic).length >=
        (settings.max_pakistan_per_topic ?? 3)
    )
      return 'enough stories on this subject';
    return null;
  };
  const fill = (
    /** @type {'min' | 'max'} */ bound,
    /** @type {boolean} */ isStrict,
    /** @type {(story: T) => boolean} */ test = () => true,
  ) => {
    for (const story of ranked) {
      if (chosen.includes(story) || !test(story)) continue;
      const reason = chosen.length >= limit ? 'email is full' : obstacle(story, bound, isStrict);
      if (reason) reasons.set(story, reason);
      else {
        chosen.push(story);
        reasons.delete(story);
      }
    }
  };

  const explained = ranked.filter(canBeExplained);
  const important = explained.filter((story) => LEAD_CATEGORIES.includes(story.category));
  // Without any AI text the email still needs a first story.
  const lead =
    important.find(isEvent) ??
    explained.find(isEvent) ??
    important[0] ??
    explained[0] ??
    ranked.find((story) => LEAD_CATEGORIES.includes(story.category) && isEvent(story)) ??
    ranked[0];
  if (lead) {
    chosen.push(lead);
    // Every section gets its minimum first. Pakistan is balanced by subject, unless too few stories
    // would be left.
    fill('min', true);
    fill('min', false, (story) => story.category === 'pakistan');
    fill('max', true);
  }

  const rest = chosen.slice(1).sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0));
  const regionOrder = [
    ...new Set(
      rest
        .filter((story) => story.category === 'world')
        .map((story) => story.world_region ?? 'other'),
    ),
  ].sort((a, b) => Number(a === 'other') - Number(b === 'other'));
  const sectionOrder = [
    ...new Set([...Object.keys(sections), ...rest.map((story) => story.category)]),
  ];
  const ordered = sectionOrder.flatMap((category) => {
    const own = rest.filter((story) => story.category === category);
    return category === 'world'
      ? regionOrder.flatMap((region) =>
          own.filter((story) => (story.world_region ?? 'other') === region),
        )
      : own;
  });
  return {
    chosen: lead ? [lead, ...ordered] : [],
    left_out: [...reasons]
      .filter(([story]) => !chosen.includes(story))
      .map(([story, reason]) => ({ story, reason })),
  };
}

/**
 * The order for writing: the lead first, then one story from each section in turn. So a failed
 * answer never costs a whole section.
 * @template {{ category: string }} T
 * @param {T[]} stories Best first. @returns {T[]}
 */
export function takeTurns(stories) {
  /** @type {Map<string, T[]>} */
  const sections = new Map();
  for (const story of stories)
    sections.set(story.category, [...(sections.get(story.category) ?? []), story]);
  const rounds = Math.max(0, ...[...sections.values()].map((list) => list.length));
  return Array.from({ length: rounds }, (_, round) =>
    [...sections.values()].flatMap((list) => list.slice(round, round + 1)),
  ).flat();
}

/**
 * Counts by reason or by any other field.
 * @param {string[]} values
 * @returns {Record<string, number>}
 */
export function countBy(values) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

/** @param {any[]} stories */
export const storyIds = (stories) => stories.map(idOf);
