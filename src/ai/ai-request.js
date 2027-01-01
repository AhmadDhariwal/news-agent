// Builds the Gemini requests: sorting, joining and writing.
import { HOME_ZONE, timeIn, zoneOfSource } from '../text/dates.js';
import { onlyAiAllowed } from './allowed.js';
import { JOINING_SCHEMA } from './joining.js';
import { triageSchema } from './sorting.js';
import { WRITING_SCHEMA } from './writing-schema.js';

const MAX_SORTING_TEXT = 300;
const MAX_STORY_TEXT = 9000;
const WORDS_FOR_FULL_READING = 350;

// Reads a named "## " section from prompts/editor.md.
function section(prompt, heading) {
  const part = prompt.split(/^## /m).find((text) => text.startsWith(heading));
  if (!part) throw new Error(`The prompt has no section "${heading}"`);
  return part.slice(heading.length).trim();
}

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

// Day and time in Pakistan, to see which report is the newest.
const timeOf = (ms) => {
  const iso = new Date(ms + 5 * 3600000).toISOString();
  return iso.slice(0, 16).replace('T', ' ');
};
const dayOf = (ms) => new Date(ms + 5 * 3600000).toISOString().slice(0, 10);

function sourceTypeOf(ownership) {
  if (!ownership) return null;
  if (ownership === 'state') return 'state-controlled media';
  return 'government source';
}

function forAi(
  { id, source_id, source_name, ownership, language, title, published_ms },
  text,
  format = dayOf,
) {
  const sourceType = sourceTypeOf(ownership);
  const item = {
    id,
    source: source_name,
  };
  if (sourceType) item.source_type = sourceType;
  item.language = language;
  if (published_ms) {
    item.published = format(published_ms);
    // "Today" in the text is the day at the source.
    const zone = zoneOfSource(source_id);
    if (format === timeOf && zone !== HOME_ZONE)
      item.published_at_source = `${timeIn(published_ms, zone)} (${zone})`;
  }
  item.title = title;
  item.text = text;
  return item;
}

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
      const entry = {
        ...forAi(article, article.snippet.slice(0, MAX_SORTING_TEXT)),
        probably_same_as_story: article.linked_story_id ?? article.hint_story_id ?? null,
      };
      if (similar.length > 0) entry.similar_articles = similar;
      return entry;
    }),
  };
  return geminiRequest(prompt, 'Sorting', data, triageSchema(categories));
}

export function joiningRequest(prompt, stories) {
  const data = {
    stories: stories.map(({ story_id, headline, state, summary }) => {
      const entry = { id: story_id, headline };
      if (summary) entry.summary = summary.slice(0, 200);
      entry.already_sent = state === 'sent';
      return entry;
    }),
  };
  return geminiRequest(prompt, 'Joining', data, JOINING_SCHEMA);
}

// The texts of one story, together at most MAX_STORY_TEXT characters.
// The first article has the most room.
function articleTextsForAi(articles) {
  let room = MAX_STORY_TEXT;
  return onlyAiAllowed(articles).map((article) => {
    const raw = article.text ?? article.snippet;
    const text = raw.slice(0, Math.max(room, 500));
    room -= text.length;
    return forAi(article, text, timeOf);
  });
}

// What the answer for each story may contain. A short source allows only a short reading version.
export function storyRequests(stories) {
  return stories.map((story) => {
    const articles = articleTextsForAi(story.articles);
    const allowed = onlyAiAllowed(story.articles);
    const longest = Math.max(0, ...articles.map(({ text }) => text.split(/\s+/).length));
    let shortMax = 400;
    if (story.is_lead) shortMax = 600;
    let sourceText = articles.map(({ title, text }) => `${title}\n${text}`).join('\n');
    if (story.previous) {
      sourceText += `\n${story.previous.headline}\n${story.previous.what_happened}`;
    }
    const maxPublished = Math.max(0, ...allowed.map((article) => article.published_ms ?? 0));
    return {
      story_ref: story.story_id,
      category: story.category ?? null,
      short_max: shortMax,
      reading_max_words: Math.max(40, Math.min(WORDS_FOR_FULL_READING, Math.round(longest * 0.9))),
      source_text: sourceText,
      articles: articles.map(({ id, source, language, title, text }) => ({
        id,
        source,
        language,
        title,
        text,
        published_ms: allowed.find((article) => article.id === id)?.published_ms ?? 0,
        time_zone: zoneOfSource(allowed.find((article) => article.id === id)?.source_id),
      })),
      has_previous: Boolean(story.previous),
      published_ms: maxPublished || undefined,
      needs_attribution: allowed.length > 0 && allowed.every(({ ownership }) => Boolean(ownership)),
      is_government:
        allowed.length > 0 && allowed.every(({ ownership }) => ownership === 'government'),
    };
  });
}

export function writingRequest(prompt, stories) {
  const limits = new Map(storyRequests(stories).map((request) => [request.story_ref, request]));
  const data = {
    today: dayOf(Date.now()),
    stories: stories.map((story) => {
      const limit = limits.get(story.story_id);
      const entry = {
        story_ref: story.story_id,
        short_max_characters: (limit?.short_max ?? 400) - 20,
        reading_max_words: limit?.reading_max_words,
        already_published: story.previous,
      };
      if (story.refused_because) entry.fix_this_mistake = story.refused_because;
      entry.articles = articleTextsForAi(story.articles);
      return entry;
    }),
  };
  return geminiRequest(prompt, 'Writing', data, WRITING_SCHEMA);
}

// One question for each batch of stories, with everything needed to check the answer.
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

// Reads the text of a Gemini answer. Errors starting with "No answer" mean Gemini was unavailable.
export function answerText({ statusCode, body, error }) {
  if (error) throw new Error('No answer: no connection or timeout');
  if (statusCode !== 200) {
    throw new Error(`No answer: HTTP ${statusCode} ${body?.error?.status ?? ''}`.trim());
  }
  const candidate = body?.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') {
    const reason = candidate?.finishReason ?? body?.promptFeedback?.blockReason ?? 'empty';
    throw new Error(`Incomplete answer: ${reason}`);
  }
  return (candidate.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? '')
    .join('');
}
