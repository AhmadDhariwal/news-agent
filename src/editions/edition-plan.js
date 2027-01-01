// Decides which stories are in an email, in which section, and why the others are left out.
import { deathCounts } from '../ai/writing-deaths.js';
import { conceptsOf } from '../matching/match.js';
import { createStoryComparer } from '../matching/same-story.js';
import { extractDirections } from '../matching/dedupe.js';
import { numbersDoNotFit, numbersIn } from '../text/check-text.js';
import { dayIn } from '../text/dates.js';
import { priceSubjectsOf, validUntil } from './prices.js';
import {
  coverageFactor,
  isFreshEnough,
  isMajorLoss,
  isPicturePost,
  isReactionTitle,
  isRoundUp,
  isTradeOrPolicy,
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
const LOSS_MARGIN = 1;
const MANY_DEATHS_COUNT = 10;
const MAX_LOSS_ORIGINALS = 2;

// The publishers of a story that no major publisher reports. A story without AI counts only for
// the one article it shows.
export function smallPublishersOf(story) {
  const all =
    story.articles?.filter((article) => article.ai_mode === 'full') ?? story.coverage ?? [];
  let used = all;
  if (story.is_ai === false) {
    const shown = all.filter((article) =>
      story.sources?.some((source) => source.name === article.name),
    );
    if (shown.length > 0) used = shown;
  }
  if (used.some((article) => article.is_major)) return [];
  return [...new Set(used.map(publisherOf))];
}

// Counts the stories of each publisher, with all feeds of one publisher as one: Geo with Jang, both
// Aaj sites, both BBC sites. `coverage` gives the publisher of each source name.
export function countPublisherGroups(stories) {
  const groupOf = new Map(
    stories.flatMap((story) =>
      (story.coverage ?? []).map((source) => [source.name, source.publisher ?? source.name]),
    ),
  );
  return countBy(
    stories.flatMap((story) => [
      ...new Set((story.sources ?? []).map((source) => groupOf.get(source.name) ?? source.name)),
    ]),
  );
}

// An event, not a comment about one. Gemini says it when it writes the story, and clear titles are
// also checked here.
const isEvent = (story) =>
  (story.content_en?.kind ?? 'event') === 'event' &&
  !isReactionTitle(story.content_en?.headline ?? story.content_ur?.headline ?? story.headline);

// A story that has an accepted AI text, or can still get one.
const canBeExplained = (story) => story.is_waiting || story.is_ai !== false;

// An original text is shown only with at least one sentence below its headline.
const isOriginal = (story) => !story.is_waiting && story.is_ai === false;
function hasNoText(story) {
  const contents = [story.content_en, story.content_ur].filter(Boolean);
  return (
    !story.is_waiting &&
    contents.length > 0 &&
    contents.every((content) => !String(content.what_happened ?? '').trim())
  );
}

// Fuel prices in Pakistan change almost daily, so only the newest report about them counts.
const fuelsOf = (story) =>
  priceSubjectsOf(
    story.content_en?.headline ?? story.content_ur?.headline ?? story.headline,
  ).filter((subject) => ['petrol', 'diesel'].includes(subject));
function hasNewerPrice(story, stories) {
  const own = fuelsOf(story);
  if (own.length === 0) return false;
  return stories.some(
    (other) =>
      other !== story &&
      other.country === story.country &&
      (publishedMsOf(other) ?? 0) > (publishedMsOf(story) ?? 0) &&
      fuelsOf(other).some((subject) => own.includes(subject)),
  );
}

const contentsOf = (story) => [story.content_en, story.content_ur].filter(Boolean);
function hasManyDeaths(story) {
  const contents = contentsOf(story);
  const texts = contents.map(
    (content) => `${content.headline ?? ''}\n${content.what_happened ?? ''}`,
  );
  if (texts.length === 0) texts.push(String(story.headline ?? ''));
  return texts.some((text) => deathCounts(text).some((count) => count >= MANY_DEATHS_COUNT));
}
const headlinesOf = (story) => {
  const own = contentsOf(story).map((content) => content.headline);
  return own.length > 0 ? own : [story.headline ?? ''];
};
// The end of an event: a decision, a win, an arrest, a rescue. "Up" and "down" are not here, because
// "death toll rises" says nothing without its number.
const RESULT_TAGS = ['win', 'loss', 'draw', 'approve', 'reject'];
const RESULT_WORDS = new Set([
  ...conceptsOf(
    'arrested restored rescued ended signed ceasefire truce surrendered verdict elected convicted',
  ),
  ...conceptsOf('بازیاب ختم دستخط منتخب'),
]);
// "رہا" is "released", and in "ہو رہا ہے" only a part of the verb.
const resultsOf = (text) => [
  ...extractDirections(text.replace(/رہا(?= (?:ہے|ہوں|تھا))/g, ' ')).filter((tag) =>
    RESULT_TAGS.includes(tag),
  ),
  ...[...conceptsOf(text)].filter((word) => RESULT_WORDS.has(word)),
];

// True when the first story of the last email has another number of deaths or another result now.
// Only then may it be the first story again.
function hasNewLead(story, last) {
  const before = [
    ...headlinesOf(last),
    ...contentsOf(last).map((content) => content.what_happened ?? ''),
  ].join('\n');
  const now = [...headlinesOf(story), story.what_changed ?? ''];
  const [numbers, results] = [numbersIn(before), resultsOf(before)];
  return now.some(
    (text) =>
      deathCounts(text).some((number) => !numbers.includes(number)) ||
      resultsOf(text).some((result) => !results.includes(result)),
  );
}

const idOf = (story) => story.story_id ?? story.id;

// Plans the stories for one edition, returning `{ chosen, left_out }` with `chosen` in email order
// (lead first). `isSameSubject` checks if two stories cover one larger subject in any section.
// `lastLead` is the first story of the last sent edition, as the reader got it.
export function planEdition(
  stories,
  { settings, nowMs, slot = null, isSame = null, isSameSubject = () => false, lastLead = null },
) {
  const limit = settings.max_stories;
  const sections = settings.sections ?? DEFAULT_SECTIONS;
  const reasons = new Map();
  const score = new Map(
    stories.map((story) => [
      story,
      scoreStory(story, nowMs) * coverageFactor(story.major_count ?? 0),
    ]),
  );
  const today = dayIn(nowMs);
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
      else if (
        isRoundUp(story.headline) ||
        isRoundUp(story.content_en?.headline ?? story.content_ur?.headline)
      )
        reasons.set(story, 'only a round-up');
      else if (hasNoText(story)) reasons.set(story, 'no text below the headline');
      // A text saved before this rule. New texts are refused before they are saved.
      else if (story.is_ai && story.content_en && numbersDoNotFit(story.content_en))
        reasons.set(story, 'numbers in the text do not fit together');
      // The last valid day of a price or rule is before the day of the email.
      else if ((validUntil(story) ?? today) < today) reasons.set(story, 'no longer valid');
      else if (hasNewerPrice(story, stories)) reasons.set(story, 'a newer price is known');
      else if (story.importance < (settings.min_importance ?? 4))
        reasons.set(story, 'not important enough');
      else if (
        !isFreshEnough(publishedMsOf(story), {
          nowMs,
          slot,
          importance: story.importance,
          settings,
          category: story.category,
          wasSent: Boolean(story.was_sent),
        })
      )
        reasons.set(story, 'too old');
      // The reader already has this story, and nothing new can be named.
      else if (story.was_sent && !story.is_waiting && !story.what_changed)
        reasons.set(story, 'nothing new since the last email');
      return !reasons.has(story);
    });

  const chosen = [];
  const inSection = (category) => chosen.slice(1).filter((story) => story.category === category);
  const count = (test) => chosen.filter(test).length;

  // Returns why a story cannot be added yet, or null. `isStrict` applies the soft topic limit.
  const obstacle = (story, bound, isStrict, maxOriginal = settings.max_without_ai ?? 3) => {
    if (isOriginal(story) && count(isOriginal) >= maxOriginal)
      return 'enough stories without AI text';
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
  const fill = (bound, isStrict, test = () => true) => {
    for (const story of ranked) {
      if (chosen.includes(story) || !test(story)) continue;
      let reason;
      if (chosen.length >= limit) reason = 'email is full';
      else reason = obstacle(story, bound, isStrict);
      if (reason) reasons.set(story, reason);
      else {
        chosen.push(story);
        reasons.delete(story);
      }
    }
  };

  // When Gemini is down, more original texts are better than a nearly empty email: up to min_stories,
  // the most important first. First with the normal limits for sections, regions and websites, and
  // then with only the limits for one event and one subject.
  const fillWithOriginals = () => {
    const smallest = settings.min_stories ?? 15;
    const originals = ranked.filter(isOriginal).sort((a, b) => b.importance - a.importance);
    for (const hasLimits of [true, false])
      for (const story of originals) {
        if (chosen.length >= Math.min(smallest, limit)) return;
        if (chosen.includes(story)) continue;
        const isTooMuch = hasLimits
          ? obstacle(story, 'max', false, Infinity)
          : (story.event_id && count((one) => one.event_id === story.event_id) >= MAX_PER_EVENT) ||
            count((one) => isSameSubject(one, story)) >= MAX_PER_SUBJECT;
        if (isTooMuch) continue;
        chosen.push(story);
        reasons.delete(story);
      }
  };

  // An original text about one event with at least 10 deaths gets a place in a full email by
  // replacing the weakest lower-or-equal story of its section. At most 2, counting for
  // max_without_ai, never replacing the lead or another story with many deaths.
  const addMajorLossOriginals = () => {
    const candidates = ranked
      .filter(
        (story) =>
          !chosen.includes(story) && isOriginal(story) && isEvent(story) && hasManyDeaths(story),
      )
      .sort((a, b) => b.importance - a.importance || (score.get(b) ?? 0) - (score.get(a) ?? 0));
    if (candidates.length === 0) return;
    let compareSame = isSame;
    if (!compareSame) compareSame = createStoryComparer(stories).isSame;
    const isSameEvent = (other, story) =>
      (Boolean(story.event_id) && other.event_id === story.event_id) || compareSame(other, story);
    const maxOriginal = settings.max_without_ai ?? 3;
    let added = 0;
    for (const story of candidates) {
      if (added >= MAX_LOSS_ORIGINALS) break;
      if (chosen.some((other) => isSameEvent(other, story))) continue;
      const sectionMax = (sections[story.category] ?? { max: 4 }).max;
      if (
        chosen.length < limit &&
        inSection(story.category).length < sectionMax &&
        count(isOriginal) < maxOriginal
      ) {
        chosen.push(story);
        reasons.delete(story);
        added += 1;
        continue;
      }
      const replaceable = chosen
        .slice(1)
        .filter(
          (other) =>
            other.category === story.category &&
            !hasManyDeaths(other) &&
            other.importance <= story.importance &&
            (count(isOriginal) < maxOriginal || isOriginal(other)),
        )
        .sort((a, b) => a.importance - b.importance || (score.get(a) ?? 0) - (score.get(b) ?? 0));
      const victim = replaceable[0];
      if (!victim) continue;
      chosen[chosen.indexOf(victim)] = story;
      reasons.set(victim, 'replaced by a story with many deaths');
      reasons.delete(story);
      added += 1;
    }
  };

  // The first story is the most important one, also when a smaller one is newer. With the same
  // importance many deaths or a disaster come first, and then the normal order.
  const byWeight = [...ranked].sort(
    (a, b) => b.importance - a.importance || Number(isMajorLoss(b)) - Number(isMajorLoss(a)),
  );
  const chooseLead = (candidates) => {
    const explained = candidates.filter(canBeExplained);
    const important = explained.filter((story) => LEAD_CATEGORIES.includes(story.category));
    // Without any AI text the email still needs a first story.
    const first =
      important.find(isEvent) ??
      explained.find(isEvent) ??
      important[0] ??
      explained[0] ??
      candidates.find((story) => LEAD_CATEGORIES.includes(story.category) && isEvent(story)) ??
      candidates[0];
    // Many deaths or a disaster lead before a decision about trade or rules of about the same
    // importance (at most one point lower), also when the decision is newer.
    if (first && isTradeOrPolicy(first) && !isMajorLoss(first)) {
      const loss = important.find(
        (story) =>
          isEvent(story) &&
          isMajorLoss(story) &&
          story.importance >= first.importance - LOSS_MARGIN,
      );
      if (loss) return loss;
    }
    return first;
  };
  // One story does not lead two emails in a row without a new number of deaths or a new result,
  // unless it is the only one.
  const isOldLead = (story) =>
    lastLead !== null && idOf(story) === lastLead.story_id && !hasNewLead(story, lastLead);
  const lead = chooseLead(byWeight.filter((story) => !isOldLead(story))) ?? chooseLead(byWeight);
  if (lead) {
    chosen.push(lead);
    // Every section gets its minimum first. Pakistan is balanced by subject, unless too few stories
    // would be left.
    fill('min', true);
    fill('min', false, (story) => story.category === 'pakistan');
    fill('max', true);
    fillWithOriginals();
    addMajorLossOriginals();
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
    if (category !== 'world') return own;
    return regionOrder.flatMap((region) =>
      own.filter((story) => (story.world_region ?? 'other') === region),
    );
  });
  let finalChosen = [];
  if (lead) finalChosen = [lead, ...ordered];
  return {
    chosen: finalChosen,
    left_out: [...reasons]
      .filter(([story]) => !chosen.includes(story))
      .map(([story, reason]) => ({ story, reason })),
  };
}

// The order for writing: the lead first, then one story from each section in turn, so a failed
// answer never costs a whole section. Expects stories sorted best first.
export function takeTurns(stories) {
  const sections = new Map();
  for (const story of stories) {
    sections.set(story.category, [...(sections.get(story.category) ?? []), story]);
  }
  const rounds = Math.max(0, ...[...sections.values()].map((list) => list.length));
  return Array.from({ length: rounds }, (_, round) =>
    [...sections.values()].flatMap((list) => list.slice(round, round + 1)),
  ).flat();
}

// Counts by reason or by any other field.
export function countBy(values) {
  const counts = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

export const storyIds = (stories) => stories.map(idOf);
