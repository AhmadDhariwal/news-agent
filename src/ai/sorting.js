// Schema and validation for sorting articles into stories.
import { isPakistan, TOPICS, WORLD_REGIONS } from '../places/regions.js';
import { isVaguePlace } from '../places/story-place.js';
import { parseList } from './allowed.js';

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
            country: { type: 'string' },
            world_region: { type: 'string', enum: WORLD_REGIONS.map(({ id }) => id) },
            topic: { type: 'string', enum: TOPICS },
          },
          required: [
            'article_ids',
            'existing_story_id',
            'category',
            'importance',
            'status',
            'country',
            'world_region',
            'topic',
          ],
        },
      },
    },
    required: ['stories'],
  };
}

/**
 * Checks the sorting answer. Only known IDs pass, and each article is used once. One wrong entry
 * does not spoil the others: its articles are returned as missing, so they can be asked again.
 * @param {string} text
 * @param {{ articleIds: number[], storyIds: number[], categories: string[] }} known
 * @returns {{ stories: any[], missing: number[] }}
 */
export function validateTriage(text, { articleIds, storyIds, categories }) {
  const open = new Set(articleIds);
  const stories = parseList(text, 'stories').flatMap((story) => {
    if (!Array.isArray(story?.article_ids) || !categories.includes(story.category)) return [];
    if (!Number.isInteger(story.importance) || story.importance < 1 || story.importance > 10)
      return [];
    if (!['new', 'development', 'repeat'].includes(story.status)) return [];
    const isKnownStory = storyIds.includes(story.existing_story_id);
    // A repeat of an unknown story cannot be saved. The articles are asked again.
    if (story.status !== 'new' && !isKnownStory) return [];
    const ids = story.article_ids.filter((/** @type {number} */ id) => open.delete(id));
    if (ids.length === 0) return [];
    const named =
      typeof story.country === 'string'
        ? story.country
            .replace(/[^\p{L}\p{M} .'’()-]/gu, '')
            .trim()
            .slice(0, 40)
        : '';
    // News about Pakistan and another country is Pakistan news.
    let country = named;
    if (isPakistan(named)) country = 'Pakistan';
    else if (named && isVaguePlace(named)) country = 'International';
    const region = WORLD_REGIONS.some(({ id }) => id === story.world_region)
      ? story.world_region
      : 'other';
    // News that Pakistani media report from abroad is World news, even when the model says
    // "pakistan".
    const isAbroad =
      Boolean(country) &&
      country !== 'Pakistan' &&
      (country !== 'International' || region !== 'south-asia');
    let category = story.category;
    if (story.category === 'pakistan' && isAbroad && categories.includes('world')) {
      category = 'world';
    } else if (
      story.category === 'world' &&
      country === 'Pakistan' &&
      categories.includes('pakistan')
    ) {
      category = 'pakistan';
    }
    return [
      {
        article_ids: ids,
        existing_story_id: story.status === 'new' ? null : story.existing_story_id,
        category,
        importance: story.importance,
        status: story.status,
        country: country || null,
        world_region: region,
        topic: TOPICS.includes(story.topic) ? story.topic : 'other',
      },
    ];
  });
  if (stories.length === 0) throw new Error('The answer has no usable story');
  return { stories, missing: [...open] };
}
