// What may be sent to Gemini, and what may be accepted from it.
import { normalizeTitle } from './normalize.js';

/**
 * The last gate before every AI request. Only sources marked "full" pass.
 * @template {{ ai_mode: string }} T
 * @param {T[]} articles
 * @returns {T[]}
 */
export function onlyAiAllowed(articles) {
  return articles.filter((article) => article.ai_mode === 'full');
}

/** @param {string[]} categories */
export function triageSchema(categories) {
  return {
    type: 'object',
    properties: {
      stories: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            article_ids: { type: 'array', items: { type: 'integer' } },
            existing_story_id: { type: ['integer', 'null'] },
            category: { type: 'string', enum: categories },
            importance: { type: 'integer', minimum: 1, maximum: 10 },
            status: { type: 'string', enum: ['new', 'development', 'repeat'] },
          },
          required: ['article_ids', 'existing_story_id', 'category', 'importance', 'status'],
        },
      },
    },
    required: ['stories'],
  };
}

const TEXT_FIELDS = ['headline', 'what_happened', 'why_it_matters', 'background', 'conflicting_reports'];
const REQUIRED_TEXT = ['headline', 'what_happened'];
const MAX_LENGTH = { headline: 160, what_happened: 900, why_it_matters: 350, background: 500, conflicting_reports: 500 };

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'in', 'on', 'of', 'to', 'for', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'it', 'its', 'this', 'that', 'these', 'those', 'by', 'at', 'as', 'and', 'or', 'with', 'from', 'has',
  'have', 'had', 'will', 'would', 'could', 'should', 'can', 'may', 'about', 'into', 'over', 'after',
  'کی', 'کے', 'کا', 'کو', 'میں', 'نے', 'سے', 'پر', 'ہے', 'ہیں', 'تھا', 'تھی', 'تھے', 'اور', 'یہ',
  'وہ', 'اس', 'ان', 'کہ', 'بھی', 'ہو', 'ہوا', 'ہوئی', 'ہوئے', 'کر', 'کیا', 'گیا', 'گئی', 'گئے', 'گا', 'گی', 'گے',
]);

const languageSchema = {
  type: 'object',
  properties: Object.fromEntries(
    TEXT_FIELDS.map((field) => [field, { type: REQUIRED_TEXT.includes(field) ? 'string' : ['string', 'null'] }]),
  ),
  required: REQUIRED_TEXT,
};

export const WRITING_SCHEMA = {
  type: 'object',
  properties: {
    stories: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          story_ref: { type: 'integer' },
          what_changed: { type: ['string', 'null'] },
          english: languageSchema,
          urdu: languageSchema,
        },
        required: ['story_ref', 'what_changed', 'english', 'urdu'],
      },
    },
  },
  required: ['stories'],
};

/** @param {string} text @returns {any} */
function parseStories(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The answer is not valid JSON');
  }
  if (!Array.isArray(data?.stories)) throw new Error('The answer has no stories list');
  return data.stories;
}

/**
 * Checks the sorting answer. Every article must be used exactly once, with known IDs only.
 * @param {string} text
 * @param {{ articleIds: number[], storyIds: number[], categories: string[] }} known
 * @param {{ allowMissing?: boolean }} [options] allowMissing: articles without an answer wait for the next edition.
 */
export function validateTriage(text, { articleIds, storyIds, categories }, { allowMissing = false } = {}) {
  const stories = parseStories(text);
  const open = new Set(articleIds);
  for (const story of stories) {
    if (!Array.isArray(story?.article_ids) || story.article_ids.length === 0) throw new Error('A story has no articles');
    for (const id of story.article_ids) {
      if (!open.delete(id)) throw new Error(`Article ${id} is unknown or used twice`);
    }
    if (story.existing_story_id !== null && !storyIds.includes(story.existing_story_id)) {
      throw new Error(`Story ${story.existing_story_id} is unknown`);
    }
    if (!categories.includes(story.category)) throw new Error('Unknown category');
    if (!Number.isInteger(story.importance) || story.importance < 1 || story.importance > 10) throw new Error('Importance must be 1 to 10');
    if (!['new', 'development', 'repeat'].includes(story.status)) throw new Error('Unknown status');
    if ((story.status === 'new') !== (story.existing_story_id === null)) throw new Error('Status and existing story do not match');
  }
  if (open.size > 0 && !(allowMissing && stories.length > 0)) throw new Error(`Articles missing from the answer: ${[...open].join(', ')}`);
  return stories;
}

/**
 * True when why_it_matters only repeats words already stated in the headline or what_happened.
 * @param {string | null | undefined} why
 * @param {string | null | undefined} headline
 * @param {string | null | undefined} whatHappened
 */
export function isRedundantWhyItMatters(why, headline, whatHappened) {
  const whyNorm = normalizeTitle(String(why ?? ''));
  if (!whyNorm) return true;
  const storyNorm = normalizeTitle(`${headline ?? ''} ${whatHappened ?? ''}`);
  if (!storyNorm) return false;
  if (storyNorm.includes(whyNorm)) return true;
  const storyWords = new Set(storyNorm.split(' ').filter((word) => word && !STOP_WORDS.has(word)));
  const whyWords = whyNorm.split(' ').filter((word) => word && !STOP_WORDS.has(word));
  if (whyWords.length === 0) return true;
  const repeated = whyWords.filter((word) => storyWords.has(word)).length;
  return repeated / whyWords.length >= 0.75;
}

/**
 * @param {any} content
 * @param {'english' | 'urdu'} language
 */
function checkContent(content, language) {
  /** @type {Record<string, string | null>} */
  const clean = {};
  for (const field of TEXT_FIELDS) {
    const value = content?.[field];
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text && REQUIRED_TEXT.includes(field)) throw new Error(`${language} ${field} is missing`);
    if (text.length > MAX_LENGTH[/** @type {keyof typeof MAX_LENGTH} */ (field)]) throw new Error(`${language} ${field} is too long`);
    if (/https?:|www\./i.test(text)) throw new Error(`${language} ${field} contains a link`);
    clean[field] = text || null;
  }
  const isUrdu = /[\u0600-\u06ff]/.test(clean.headline ?? '') && /[\u0600-\u06ff]/.test(clean.what_happened ?? '');
  if (isUrdu !== (language === 'urdu')) throw new Error(`${language} text is in the wrong language`);
  const foreign = language === 'urdu' ? /[^\p{Script=Arabic}\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u : /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;
  if (foreign.test(Object.values(clean).join(' '))) throw new Error(`${language} text contains letters of another script`);
  if (clean.why_it_matters && isRedundantWhyItMatters(clean.why_it_matters, clean.headline, clean.what_happened)) {
    clean.why_it_matters = null;
  }
  return clean;
}

/**
 * Checks the written stories. Each requested story must come back exactly once.
 * @param {string} text
 * @param {number[]} storyRefs
 * @param {{ keepValid?: boolean }} [options] keepValid: leave out wrong stories instead of refusing the whole answer.
 */
export function validateWriting(text, storyRefs, { keepValid = false } = {}) {
  const open = new Set(storyRefs);
  const check = (/** @type {any} */ story) => {
    if (!open.delete(story?.story_ref)) throw new Error(`Story ${story?.story_ref} is unknown or used twice`);
    return {
      story_ref: story.story_ref,
      what_changed: typeof story.what_changed === 'string' ? story.what_changed.trim() || null : null,
      english: checkContent(story.english, 'english'),
      urdu: checkContent(story.urdu, 'urdu'),
    };
  };
  const stories = parseStories(text).flatMap((/** @type {any} */ story) => {
    try {
      return [check(story)];
    } catch (error) {
      if (keepValid) return [];
      throw error;
    }
  });
  if (keepValid && stories.length === 0) throw new Error('No story in the answer is correct');
  if (!keepValid && open.size > 0) throw new Error(`Stories missing from the answer: ${[...open].join(', ')}`);
  return stories;
}
