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

// Checks which stories belong together. Unknown and repeated IDs are left out.
export function validateJoining(text, storyIds) {
  const open = { same: new Set(storyIds), related: new Set(storyIds) };
  return parseList(text, 'groups').flatMap((group) => {
    if (!open[group?.relation] || !Array.isArray(group.story_ids)) return [];
    const ids = group.story_ids.filter((id) => open[group.relation].delete(id));
    if (ids.length <= 1) return [];
    return [{ relation: group.relation, story_ids: ids }];
  });
}
