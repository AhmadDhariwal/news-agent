// Schema and validation for joining stories about the same or related events.
import { parseList } from './allowed.js';

export const JOINING_SCHEMA = {
  type: 'object',
  properties: {
    groups: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          relation: { type: 'string', enum: ['same', 'related'] },
          story_ids: { type: 'array', items: { type: 'integer' } },
        },
        required: ['relation', 'story_ids'],
      },
    },
  },
  required: ['groups'],
};

/**
 * Checks which stories belong together. Unknown and repeated IDs are left out.
 * @param {string} text
 * @param {number[]} storyIds
 * @returns {Array<{ relation: 'same' | 'related', story_ids: number[] }>}
 */
export function validateJoining(text, storyIds) {
  /** @type {Record<string, Set<number>>} */
  const open = { same: new Set(storyIds), related: new Set(storyIds) };
  return parseList(text, 'groups').flatMap((group) => {
    if (!open[group?.relation] || !Array.isArray(group.story_ids)) return [];
    const ids = group.story_ids.filter((/** @type {number} */ id) =>
      open[group.relation].delete(id),
    );
    return ids.length > 1 ? [{ relation: group.relation, story_ids: ids }] : [];
  });
}
