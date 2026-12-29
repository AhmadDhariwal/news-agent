// Builds the two Gemini requests: sorting and writing.
import { onlyAiAllowed, triageSchema, WRITING_SCHEMA } from './ai-schema.js';

/**
 * @typedef {{ id: number, ai_mode: string, source_name: string, language: string, title: string, snippet: string }} AiArticle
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
    systemInstruction: { parts: [{ text: `${section(prompt, 'Rules')}\n\n${section(prompt, task)}` }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(data) }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 16384, responseMimeType: 'application/json', responseJsonSchema: schema },
  };
}

/** @param {AiArticle} article */
const forAi = ({ id, source_name, language, title, snippet }) => ({ id, source: source_name, language, title, text: snippet });

/**
 * @param {string} prompt
 * @param {{ articles: Array<AiArticle & { linked_story_id: number | null, hint_story_id?: number | null, similar_article_ids?: number[] }>, recentStories: Array<{ id: number, headline: string }>, categories: string[] }} input
 */
export function sortingRequest(prompt, { articles, recentStories, categories }) {
  const allowed = onlyAiAllowed(articles);
  const batchIds = new Set(allowed.map((article) => article.id));
  const data = {
    recent_stories: recentStories.map(({ id, headline }) => ({ id, headline })),
    articles: allowed.map((article) => {
      const similar = (article.similar_article_ids ?? []).filter((id) => batchIds.has(id) && id !== article.id);
      return {
        ...forAi(article),
        probably_same_as_story: article.linked_story_id ?? article.hint_story_id ?? null,
        ...(similar.length > 0 ? { similar_articles: similar } : {}),
      };
    }),
  };
  return geminiRequest(prompt, 'Sorting', data, triageSchema(categories));
}

/**
 * @param {string} prompt
 * @param {Array<{ story_id: number, previous: { headline: string, what_happened: string } | null, articles: AiArticle[] }>} stories
 */
export function writingRequest(prompt, stories) {
  const data = {
    stories: stories.map((story) => ({
      story_ref: story.story_id,
      already_published: story.previous,
      articles: onlyAiAllowed(story.articles).map(forAi),
    })),
  };
  return geminiRequest(prompt, 'Writing', data, WRITING_SCHEMA);
}

/**
 * Reads the text of a Gemini answer. Errors that start with "No answer" mean that Gemini was not available.
 * @param {{ statusCode?: number, body?: any, error?: any }} response
 * @returns {string}
 */
export function answerText({ statusCode, body, error }) {
  if (error) throw new Error('No answer: no connection or timeout');
  if (statusCode !== 200) throw new Error(`No answer: HTTP ${statusCode} ${body?.error?.status ?? ''}`.trim());
  const candidate = body?.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') throw new Error(`Incomplete answer: ${candidate?.finishReason ?? body?.promptFeedback?.blockReason ?? 'empty'}`);
  return (candidate.content?.parts ?? []).filter((/** @type {any} */ part) => !part.thought).map((/** @type {any} */ part) => part.text ?? '').join('');
}
