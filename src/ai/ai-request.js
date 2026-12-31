// Builds the Gemini requests: sorting, joining and writing.
import { onlyAiAllowed } from './allowed.js';
import { JOINING_SCHEMA } from './joining.js';
import { triageSchema } from './sorting.js';
import { WRITING_SCHEMA } from './writing-schema.js';

const MAX_SORTING_TEXT = 300;
const MAX_STORY_TEXT = 9000;
const WORDS_FOR_FULL_READING = 350;

/**
 * @typedef {{ id: number, ai_mode: string, source_name: string, ownership?: string | null,
 *   language: string, title: string, snippet: string, text?: string, published_ms?: number }}
 *   AiArticle
 */

/** @param {string} prompt The text of prompts/editor.md. @param {string} heading */
function section(prompt, heading) {
  const part = prompt.split(/^## /m).find((text) => text.startsWith(heading));
  if (!part) throw new Error(`The prompt has no section "${heading}"`);
  return part.slice(heading.length).trim();
}

/** @param {string} prompt @param {string} task @param {unknown} data @param {object} schema */
function geminiRequest(prompt, task, data, schema) {
  return {
    systemInstruction: {
      parts: [{ text: `${section(prompt, 'Rules')}\n\n${section(prompt, task)}` }],
    },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(data) }] }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 32768,
      responseMimeType: 'application/json',
      responseJsonSchema: schema,
    },
  };
}

/** Day and time in Pakistan, to see which report is the newest. */
const timeOf = (/** @type {number} */ ms) => {
  const iso = new Date(ms + 5 * 3600000).toISOString();
  return iso.slice(0, 16).replace('T', ' ');
};
const dayOf = (/** @type {number} */ ms) => new Date(ms + 5 * 3600000).toISOString().slice(0, 10);

/** @param {string | null | undefined} ownership */
function sourceTypeOf(ownership) {
  if (!ownership) return null;
  if (ownership === 'state') return 'state-controlled media';
  return 'government source';
}

/** @param {AiArticle} article @param {string} text @param {(ms: number) => string} [format] */
const forAi = (
  { id, source_name, ownership, language, title, published_ms },
  text,
  format = dayOf,
) => {
  const sourceType = sourceTypeOf(ownership);
  return {
    id,
    source: source_name,
    ...(sourceType ? { source_type: sourceType } : {}),
    language,
    ...(published_ms ? { published: format(published_ms) } : {}),
    title,
    text,
  };
};

/**
 * @param {string} prompt
 * @param {{ articles: Array<AiArticle & { linked_story_id: number | null, hint_story_id?: number |
 *   null, similar_article_ids?: number[] }>, recentStories: Array<{ id: number,
 *   headline: string }>, categories: string[] }} input
 */
export function sortingRequest(prompt, { articles, recentStories, categories }) {
  const allowed = onlyAiAllowed(articles);
  const batchIds = new Set(allowed.map((article) => article.id));
  const data = {
    today: dayOf(Date.now()),
    recent_stories: recentStories.map(({ id, headline }) => ({ id, headline })),
    articles: allowed.map((article) => {
      const similar = (article.similar_article_ids ?? []).filter(
        (id) => batchIds.has(id) && id !== article.id,
      );
      return {
        ...forAi(article, article.snippet.slice(0, MAX_SORTING_TEXT)),
        probably_same_as_story: article.linked_story_id ?? article.hint_story_id ?? null,
        ...(similar.length > 0 ? { similar_articles: similar } : {}),
      };
    }),
  };
  return geminiRequest(prompt, 'Sorting', data, triageSchema(categories));
}

/**
 * @param {string} prompt
 * @param {Array<{ story_id: number, headline: string, state: string, summary?: string | null }>}
 *   stories
 */
export function joiningRequest(prompt, stories) {
  const data = {
    stories: stories.map(({ story_id, headline, state, summary }) => ({
      id: story_id,
      headline,
      ...(summary ? { summary: summary.slice(0, 200) } : {}),
      already_sent: state === 'sent',
    })),
  };
  return geminiRequest(prompt, 'Joining', data, JOINING_SCHEMA);
}

/**
 * The texts of one story, together at most MAX_STORY_TEXT characters. The first article has the
 * most room.
 * @param {AiArticle[]} articles
 */
function articleTextsForAi(articles) {
  let room = MAX_STORY_TEXT;
  return onlyAiAllowed(articles).map((article) => {
    const text = (article.text ?? article.snippet).slice(0, Math.max(room, 500));
    room -= text.length;
    return forAi(article, text, timeOf);
  });
}

/**
 * What the answer for each story may contain. A short source allows only a short reading version.
 * @param {Array<{ story_id: number, is_lead?: boolean, previous: any, articles: AiArticle[] }>}
 *   stories
 * @returns {import('./writing-validation.js').StoryRequest[]}
 */
export function storyRequests(stories) {
  return stories.map((story) => {
    const articles = articleTextsForAi(story.articles);
    const allowed = onlyAiAllowed(story.articles);
    const longest = Math.max(0, ...articles.map(({ text }) => text.split(/\s+/).length));
    return {
      story_ref: story.story_id,
      short_max: story.is_lead ? 600 : 400,
      reading_max_words: Math.max(40, Math.min(WORDS_FOR_FULL_READING, Math.round(longest * 0.9))),
      source_text:
        articles.map(({ title, text }) => `${title}\n${text}`).join('\n') +
        (story.previous ? `\n${story.previous.headline}\n${story.previous.what_happened}` : ''),
      articles: articles.map(({ id, source, language, title, text }) => ({
        id,
        source,
        language,
        title,
        text,
        published_ms: allowed.find((article) => article.id === id)?.published_ms ?? 0,
      })),
      has_previous: Boolean(story.previous),
      published_ms:
        Math.max(0, ...allowed.map((article) => article.published_ms ?? 0)) || undefined,
      needs_attribution: allowed.length > 0 && allowed.every(({ ownership }) => Boolean(ownership)),
    };
  });
}

/**
 * @param {string} prompt
 * @param {Array<{ story_id: number, is_lead?: boolean, previous: { headline: string,
 *   what_happened: string } | null, articles: AiArticle[], refused_because?: string }>} stories
 */
export function writingRequest(prompt, stories) {
  const limits = new Map(storyRequests(stories).map((request) => [request.story_ref, request]));
  const data = {
    today: dayOf(Date.now()),
    stories: stories.map((story) => ({
      story_ref: story.story_id,
      short_max_characters: (limits.get(story.story_id)?.short_max ?? 400) - 20,
      reading_max_words: limits.get(story.story_id)?.reading_max_words,
      already_published: story.previous,
      ...(story.refused_because ? { fix_this_mistake: story.refused_because } : {}),
      articles: articleTextsForAi(story.articles),
    })),
  };
  return geminiRequest(prompt, 'Writing', data, WRITING_SCHEMA);
}

/**
 * One question for each batch of stories, with everything that is needed to check the answer.
 * @param {string} prompt @param {any[][]} batches
 * @param {{ ai: any, budget: { deadline: string, edition_since: string, edition_limit: number },
 *   isLastTry: boolean, mayWait?: boolean }} options
 */
export function writingQuestions(prompt, batches, { ai, budget, isLastTry, mayWait = false }) {
  return batches.map((batch, index) => ({
    index,
    purpose: 'writing',
    request: writingRequest(prompt, batch),
    known: { stories: storyRequests(batch), is_last_try: isLastTry, may_wait: mayWait },
    ai,
    ...budget,
  }));
}

/**
 * Reads the text of a Gemini answer. Errors that start with "No answer" mean that Gemini was not
 * available.
 * @param {{ statusCode?: number, body?: any, error?: any }} response
 * @returns {string}
 */
export function answerText({ statusCode, body, error }) {
  if (error) throw new Error('No answer: no connection or timeout');
  if (statusCode !== 200)
    throw new Error(`No answer: HTTP ${statusCode} ${body?.error?.status ?? ''}`.trim());
  const candidate = body?.candidates?.[0];
  if (candidate?.finishReason !== 'STOP')
    throw new Error(
      `Incomplete answer: ${candidate?.finishReason ?? body?.promptFeedback?.blockReason ?? 'empty'}`,
    );
  return (candidate.content?.parts ?? [])
    .filter((/** @type {any} */ part) => !part.thought)
    .map((/** @type {any} */ part) => part.text ?? '')
    .join('');
}
