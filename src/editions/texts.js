// Chooses stories to write, orders their reports, and builds accepted or fallback story versions.
import { deathCounts } from '../ai/writing-deaths.js';
import { matchHeadlines } from '../matching/match.js';
import {
  articlesOfMainEvent,
  createStoryComparer,
  mayBeSameEvent,
} from '../matching/same-story.js';
import { placeOfStory } from '../places/story-place.js';
import { withoutCaptions } from '../text/captions.js';
import { MIXED_EVENTS, wholeSentences } from '../text/check-text.js';
import { normalizeTitle } from '../text/normalize.js';
import { planEdition, takeTurns } from './edition-plan.js';
import { lastValidDay, newestPriceOnly } from './prices.js';
import { countMajorPublishers, isRoundUp } from './rank.js';

// Counts the publishers of a story and of the restricted headlines about it.
export const majorCount = (story, matched) =>
  countMajorPublishers([...(story.articles ?? story.coverage ?? []), ...matched]);

// The reports about the event of the headline. A story joined by mistake can also have others.
function articlesAbout(story) {
  // A round-up is never a source, and of several reports about one price only the newest counts.
  const real = story.articles?.filter((article) => !isRoundUp(article.title));
  const articles = newestPriceOnly(real?.length > 0 ? real : (story.articles ?? []));
  const own = articles.filter(
    (article) =>
      article.ai_mode !== 'full' ||
      article.title === story.headline ||
      mayBeSameEvent(story.headline, `${article.title}\n${article.snippet ?? ''}`),
  );
  if (own.some((article) => article.ai_mode === 'full')) return own;
  return articles;
}

// The titles and summaries of a story that has no text yet, so it can be compared.
function contentOfWaiting(story) {
  const entries = ['en', 'ur'].map((language) => {
    const article = story.articles?.find((item) => item.language === language);
    let content = null;
    if (article) content = { headline: article.title, what_happened: article.snippet ?? '' };
    return [`content_${language}`, content];
  });
  return Object.fromEntries(entries);
}

// The most important stories first. Stories of the same importance keep their order.
const byImportance = (stories) => [...stories].sort((a, b) => b.importance - a.importance);

// Picks the stories that need text: first those for this email, then every other good and fresh
// one. The lead is first, then the most important ones; equal ones take turns by section. Restricted headlines are only counted here.
// Returns each story with `is_selected` and `is_lead`.
export function chooseStoriesToWrite({
  waiting,
  ready,
  headlines = [],
  nowMs,
  slot = null,
  settings,
  lastLead = null,
}) {
  const all = [
    ...ready.map((story) => ({ ...story, ...placeOfStory(story) })),
    ...waiting.map((story) => ({
      ...story,
      articles: articlesAbout(story),
      is_waiting: true,
      source_titles: story.articles?.map((article) => article.title),
    })),
  ];
  const matches = matchHeadlines(all, headlines);
  for (const story of all) story.major_count = majorCount(story, matches.get(story) ?? []);
  const { isSameSubject } = createStoryComparer(all, (story) => {
    if (story.is_waiting) return contentOfWaiting(story);
    return story;
  });
  const { chosen, left_out } = planEdition(all, {
    settings,
    nowMs,
    slot,
    isSameSubject,
    lastLead,
  });
  const isUseful = (reason) =>
    ![
      'not important enough',
      'too old',
      'only a picture',
      'only a round-up',
      'no longer valid',
      'a newer price is known',
    ].includes(reason);
  const [lead, ...rest] = chosen;

  const ordered = [];
  if (lead) ordered.push({ ...lead, is_selected: true, is_lead: true });
  for (const story of byImportance(takeTurns(rest))) {
    ordered.push({ ...story, is_selected: true, is_lead: false });
  }
  const extra = left_out.filter(({ reason }) => isUseful(reason)).map(({ story }) => story);
  for (const story of byImportance(takeTurns(extra))) {
    ordered.push({ ...story, is_selected: false, is_lead: false });
  }
  return ordered.filter((story) => story.is_waiting).slice(0, settings.max_written ?? 60);
}

// The publisher's own reports first, then agency copies. The most trusted and longest text leads.
export function orderArticles(articles) {
  return [...articles].sort(
    (a, b) =>
      Number(Boolean(a.agency)) - Number(Boolean(b.agency)) ||
      Number(Boolean(a.ownership)) - Number(Boolean(b.ownership)) ||
      (b.text ?? b.snippet).length - (a.text ?? a.snippet).length ||
      b.published_ms - a.published_ms,
  );
}

// The summary of a publisher without photo captions and credits. Empty when only the headline,
// a caption or a cut sentence is left.
function summaryOf(article) {
  const text = wholeSentences(withoutCaptions(article.snippet));
  return normalizeTitle(text) === normalizeTitle(article.title) ? '' : text;
}

function originalText(article) {
  const validDay = lastValidDay({ ...article, text: article.snippet });
  return {
    headline: article.title,
    what_happened: summaryOf(article),
    why_it_matters: null,
    background: null,
    conflicting_reports: null,
    reading: null,
    ...(validDay ? { valid_until: validDay } : {}),
  };
}

const SOURCE_ORDER = ['page', 'feed_full', 'feed_summary'];
const sourceRow = (article) => ({
  url: article.url,
  source_name: article.source_name,
  title: article.title,
  label: article.ownership ?? null,
});

// Builds the rows for story_versions from the accepted answers. Names and links always come from
// the database.
export function writtenVersions(stories, answers) {
  return stories.flatMap((story) => {
    const text = answers.find((item) => item.story_ref === story.story_id);
    if (!text) return [];
    const used = orderArticles(story.articles.filter((article) => article.ai_mode === 'full'));
    const bySource = new Map([...used].reverse().map((article) => [article.source_name, article]));
    let whatChanged = null;
    if (story.previous) whatChanged = text.what_changed;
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
        what_changed: whatChanged,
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

// Collects the answers of one round of writing questions, returning `{ versions, refused, weak }`.
// `weak` lists story ids of old news that get a low importance.
export function collectTexts(stories, questions, answers, attempt) {
  const byIndex = new Map(answers.map((answer) => [answer.index, answer]));
  const written = [];
  const refused = [];
  const weak = [];
  for (const { index, known } of questions.filter((question) => !question.nothing)) {
    const answer = byIndex.get(index);
    if (answer?.ok) {
      written.push(...answer.result.stories);
      weak.push(...answer.result.weak);
      refused.push(
        ...answer.result.refused.map((item) => ({
          story_id: item.story_ref,
          attempt,
          reason: item.reason,
        })),
      );
      refused.push(
        ...answer.result.stories
          .filter((story) => story.note)
          .map((story) => ({
            story_id: story.story_ref,
            attempt,
            reason: `accepted with a fault: ${story.note}`,
          })),
      );
    } else {
      refused.push(
        ...known.stories.map((story) => ({
          story_id: story.story_ref,
          attempt,
          reason: answer?.error ?? 'No answer',
        })),
      );
    }
  }
  return { versions: writtenVersions(stories, written), refused, weak };
}

// The version of a story without AI. Uses one article only, in its own language, so two reports
// are never mixed. A story without any text below the headline gets no version: it is not shown,
// and Gemini can try it again for the next edition.
export function originalVersions(stories) {
  return stories.flatMap((story) => {
    const allowed = story.articles.filter((article) => article.ai_mode === 'full');
    let pool = story.articles;
    if (allowed.length > 0) pool = allowed;
    const withoutBody = pool.map((item) => ({ ...item, text: undefined }));
    const ordered = orderArticles(withoutBody);
    // The newest report has the newest number of deaths.
    if (pool.some((item) => deathCounts(item.title).length > 0))
      ordered.sort((a, b) => b.published_ms - a.published_ms);
    const article = ordered.find((item) => summaryOf(item) !== '');
    if (!article) return [];

    const contents = { content_en: null, content_ur: null };
    if (article.language === 'en') contents.content_en = originalText(article);
    if (article.language === 'ur') contents.content_ur = originalText(article);

    const version = {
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
    return [version];
  });
}

// What the second try gets, the lead first and then the most important stories. A story that mixed two events is asked again with the reports about
// its main event only.
export function storiesToWriteAgain(stories, refused) {
  const reasons = new Map(refused.map(({ story_id, reason }) => [story_id, reason]));
  const again = stories.filter((story) => story.is_selected && reasons.has(story.story_id));
  return byImportance(again)
    .sort((a, b) => Number(Boolean(b.is_lead)) - Number(Boolean(a.is_lead)))
    .map((story) => {
      const reason = reasons.get(story.story_id) ?? '';
      const retry = { ...story, refused_because: reason };
      if (reason.startsWith(MIXED_EVENTS)) {
        retry.articles = articlesOfMainEvent(story.articles);
      }
      return retry;
    });
}

// The order for the stories not in this email yet. When a finished story (`versions`) moved to
// another section or has no AI text, its old section has a free place in this email, so other
// stories of that section go first. After that the most important ones.
export function orderOthers(stories, versions) {
  const sectionOf = new Map();
  for (const version of versions) {
    let category = null;
    if (version.is_ai) category = version.category;
    sectionOf.set(version.story_id, category);
  }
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
    .sort(
      (a, b) =>
        Number(lost.has(b.category)) - Number(lost.has(a.category)) || b.importance - a.importance,
    );
}
