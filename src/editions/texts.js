// Chooses stories to write, orders their reports, and builds accepted or fallback story versions.
import { matchHeadlines } from '../matching/match.js';
import {
  articlesOfMainEvent,
  createStoryComparer,
  mayBeSameEvent,
} from '../matching/same-story.js';
import { placeOfStory } from '../places/story-place.js';
import { MIXED_EVENTS, wholeSentences } from '../text/check-text.js';
import { planEdition, takeTurns } from './edition-plan.js';
import { countMajorPublishers } from './rank.js';

/**
 * Counts the publishers of a story and of the restricted headlines about it.
 * @param {any} story
 * @param {any[]} matched
 */
export const majorCount = (story, matched) =>
  countMajorPublishers([...(story.articles ?? story.coverage ?? []), ...matched]);

/**
 * The reports about the event of the headline. A story that was joined by mistake can also have
 * others.
 * @param {any} story
 */
function articlesAbout(story) {
  const own = story.articles?.filter(
    (/** @type {any} */ article) =>
      article.ai_mode !== 'full' ||
      article.title === story.headline ||
      mayBeSameEvent(story.headline, `${article.title}\n${article.snippet ?? ''}`),
  );
  return own?.some((/** @type {any} */ article) => article.ai_mode === 'full')
    ? own
    : story.articles;
}

/** The titles and summaries of a story that has no text yet, to compare it. @param {any} story */
const contentOfWaiting = (story) =>
  Object.fromEntries(
    ['en', 'ur'].map((language) => {
      const article = story.articles?.find((/** @type {any} */ item) => item.language === language);
      return [
        `content_${language}`,
        article ? { headline: article.title, what_happened: article.snippet ?? '' } : null,
      ];
    }),
  );

/**
 * Picks the stories that need text: first those for this email, then every other good and fresh
 * one. The lead is first, and the sections take turns.
 * Restricted headlines are only counted here.
 * @param {{ waiting: any[], ready: any[], headlines?: any[], nowMs: number, slot?: string | null,
 *   settings: any }} input
 * @returns {any[]} With is_selected and is_lead.
 */
export function chooseStoriesToWrite({
  waiting,
  ready,
  headlines = [],
  nowMs,
  slot = null,
  settings,
}) {
  const all = [
    ...ready.map((story) => ({ ...story, ...placeOfStory(story) })),
    ...waiting.map((story) => ({
      ...story,
      articles: articlesAbout(story),
      is_waiting: true,
      source_titles: story.articles?.map((/** @type {any} */ article) => article.title),
    })),
  ];
  const matches = matchHeadlines(all, headlines);
  for (const story of all) story.major_count = majorCount(story, matches.get(story) ?? []);
  const { isSameSubject } = createStoryComparer(all, (story) =>
    story.is_waiting ? contentOfWaiting(story) : story,
  );
  const { chosen, left_out } = planEdition(all, { settings, nowMs, slot, isSameSubject });
  const isUseful = (/** @type {string} */ reason) =>
    !['not important enough', 'too old', 'only a picture'].includes(reason);
  const [lead, ...rest] = chosen;
  return [
    ...(lead ? [{ ...lead, is_selected: true, is_lead: true }] : []),
    ...takeTurns(rest).map((story) => ({ ...story, is_selected: true, is_lead: false })),
    ...takeTurns(left_out.filter(({ reason }) => isUseful(reason)).map(({ story }) => story)).map(
      (story) => ({ ...story, is_selected: false, is_lead: false }),
    ),
  ]
    .filter((story) => story.is_waiting)
    .slice(0, settings.max_written ?? 60);
}

/**
 * The publisher's own reports first, then agency copies. The most trusted and longest text leads.
 * @param {any[]} articles
 */
export function orderArticles(articles) {
  return [...articles].sort(
    (a, b) =>
      Number(Boolean(a.agency)) - Number(Boolean(b.agency)) ||
      Number(Boolean(a.ownership)) - Number(Boolean(b.ownership)) ||
      (b.text ?? b.snippet).length - (a.text ?? a.snippet).length ||
      b.published_ms - a.published_ms,
  );
}

/** @param {any} article */
const originalText = (article) => ({
  headline: article.title,
  what_happened: wholeSentences(article.snippet),
  why_it_matters: null,
  background: null,
  conflicting_reports: null,
  reading: null,
});

const SOURCE_ORDER = ['page', 'feed_full', 'feed_summary'];
const sourceRow = (/** @type {any} */ article) => ({
  url: article.url,
  source_name: article.source_name,
  title: article.title,
  label: article.ownership ?? null,
});

/**
 * Builds the rows for story_versions from the accepted answers. Names and links always come from
 * the database.
 * @param {any[]} stories
 * @param {any[]} answers
 */
export function writtenVersions(stories, answers) {
  return stories.flatMap((story) => {
    const text = answers.find((item) => item.story_ref === story.story_id);
    if (!text) return [];
    const used = orderArticles(
      story.articles.filter((/** @type {any} */ article) => article.ai_mode === 'full'),
    );
    const bySource = new Map([...used].reverse().map((article) => [article.source_name, article]));
    return [
      {
        story_id: story.story_id,
        ...placeOfStory({
          ...story,
          category: text.category ?? story.category,
          is_ai: true,
          content_en: text.english,
          content_ur: text.urdu,
        }),
        what_changed: story.previous ? text.what_changed : null,
        content_en: text.english,
        content_ur: text.urdu,
        is_ai: true,
        image_url: used.find((article) => article.image_url)?.image_url ?? null,
        published_at: new Date(
          Math.max(...used.map((article) => article.published_ms)),
        ).toISOString(),
        text_source: SOURCE_ORDER.find((kind) =>
          used.some((article) => (article.text_source ?? 'feed_summary') === kind),
        ),
        sources: [...bySource.values()].map(sourceRow),
      },
    ];
  });
}

/**
 * Collects the answers of one round of writing questions.
 * @param {any[]} stories @param {any[]} questions @param {any[]} answers @param {number} attempt
 * @returns {{ versions: any[], refused: Array<{ story_id: number, attempt: number,
 *   reason: string }>, weak: number[] }} weak: old news, which gets a low importance.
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
      refused.push(
        ...answer.result.refused.map((/** @type {any} */ item) => ({
          story_id: item.story_ref,
          attempt,
          reason: item.reason,
        })),
      );
      refused.push(
        ...answer.result.stories
          .filter((/** @type {any} */ story) => story.note)
          .map((/** @type {any} */ story) => ({
            story_id: story.story_ref,
            attempt,
            reason: `accepted with a fault: ${story.note}`,
          })),
      );
    } else
      refused.push(
        ...known.stories.map((/** @type {any} */ story) => ({
          story_id: story.story_ref,
          attempt,
          reason: answer?.error ?? 'No answer',
        })),
      );
  }
  return { versions: writtenVersions(stories, written), refused, weak };
}

/**
 * The version of a story without AI. It uses one article only, in its own language, so two reports
 * are never mixed.
 * @param {any[]} stories
 */
export function originalVersions(stories) {
  return stories.map((story) => {
    const allowed = story.articles.filter(
      (/** @type {any} */ article) => article.ai_mode === 'full',
    );
    const [article] = orderArticles(
      (allowed.length > 0 ? allowed : story.articles).map((/** @type {any} */ item) => ({
        ...item,
        text: undefined,
      })),
    );
    const contents = {
      content_en: article.language === 'en' ? originalText(article) : null,
      content_ur: article.language === 'ur' ? originalText(article) : null,
    };
    return {
      story_id: story.story_id,
      ...placeOfStory({ ...story, is_ai: false, ...contents }),
      what_changed: null,
      ...contents,
      is_ai: false,
      image_url: article.image_url ?? null,
      published_at: new Date(article.published_ms).toISOString(),
      text_source: 'feed_summary',
      sources: [sourceRow(article)],
    };
  });
}

/**
 * What the second try gets. A story that mixed two events is asked again with the reports about its
 * main event only.
 * @param {any[]} stories @param {Array<{ story_id: number, reason: string }>} refused
 */
export function storiesToWriteAgain(stories, refused) {
  const reasons = new Map(refused.map(({ story_id, reason }) => [story_id, reason]));
  return stories
    .filter((story) => story.is_selected && reasons.has(story.story_id))
    .map((story) => {
      const reason = reasons.get(story.story_id) ?? '';
      return {
        ...story,
        refused_because: reason,
        ...(reason.startsWith(MIXED_EVENTS)
          ? { articles: articlesOfMainEvent(story.articles) }
          : {}),
      };
    });
}

/**
 * The order for the stories that are not in this email yet. When a finished story moved to another
 * section, its old section has a free place, so the other stories of that section are written
 * first.
 * @param {any[]} stories @param {any[]} versions The finished texts, with their section.
 */
export function orderOthers(stories, versions) {
  const sectionOf = new Map(
    versions.map((version) => [version.story_id, version.is_ai ? version.category : null]),
  );
  const lost = new Set(
    stories
      .filter(
        (story) =>
          story.is_selected &&
          sectionOf.has(story.story_id) &&
          sectionOf.get(story.story_id) !== story.category,
      )
      .map((story) => story.category),
  );
  return stories
    .filter((story) => !story.is_selected)
    .sort((a, b) => Number(lost.has(b.category)) - Number(lost.has(a.category)));
}
