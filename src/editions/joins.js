// Turns story joining answers into merge and related-event updates.
import { mayBeSameEvent } from '../matching/same-story.js';
import { isReactionTitle } from './rank.js';

/**
 * Turns the joining answer into changes. Of several stories about one event, one that the reader
 * already got stays the main one, so an older report can never come after its update. Section,
 * country, place and subject come from the newest report about the event itself.
 * @param {Array<{ relation: 'same' | 'related', story_ids: number[] }>} groups
 * @param {Array<{ story_id: number, headline?: string, state: 'sent' | 'ready' | 'waiting',
 *   importance: number, published_ms: number, summary?: string | null, category?: string,
 *   country?: string | null, world_region?: string | null, topic?: string | null }>} stories
 */
export function planJoins(groups, stories) {
  const byId = new Map(stories.map((story) => [story.story_id, story]));
  const order = { sent: 0, ready: 1, waiting: 2 };
  /** @type {Map<number, number>} */
  const joinedInto = new Map();
  const textOf = (/** @type {any} */ story) =>
    [story.headline, story.summary].filter(Boolean).join('\n');
  /**
   * Of a group, only stories that can be about one event are joined. The others are only related.
   * @type {number[][]}
   */
  const apart = [];
  const joins = groups
    .filter(({ relation }) => relation === 'same')
    .flatMap(({ story_ids }) => {
      const members = story_ids
        .map((id) => byId.get(id))
        .filter((story) => story !== undefined)
        .sort(
          (a, b) =>
            order[a.state] - order[b.state] ||
            b.importance - a.importance ||
            b.published_ms - a.published_ms ||
            a.story_id - b.story_id,
        );
      const [keep] = members;
      const others = members.filter(
        (story) =>
          story !== keep && (!keep.headline || mayBeSameEvent(textOf(keep), textOf(story))),
      );
      if (others.length < members.length - 1) apart.push(story_ids);
      if (others.length === 0) return [];
      const joined = [keep, ...others];
      for (const other of others) joinedInto.set(other.story_id, keep.story_id);
      const newest = joined
        .filter((story) => story.category)
        .sort(
          (a, b) =>
            Number(isReactionTitle(a.headline)) - Number(isReactionTitle(b.headline)) ||
            b.published_ms - a.published_ms,
        )[0];
      return [
        {
          keep: keep.story_id,
          drop: others.map((story) => story.story_id),
          importance: Math.max(...joined.map((story) => story.importance)),
          // The finished text is written again only when a newer report was added.
          rewrite:
            keep.state !== 'waiting' &&
            others.some(
              (story) => story.state === 'waiting' && story.published_ms > keep.published_ms,
            ),
          ...(newest
            ? {
                category: newest.category,
                country: newest.country ?? null,
                world_region: newest.world_region ?? null,
                topic: newest.topic ?? null,
              }
            : {}),
        },
      ];
    });
  const events = [
    ...groups.filter(({ relation }) => relation === 'related').map(({ story_ids }) => story_ids),
    ...apart,
  ]
    .map((story_ids) => {
      const ids = [...new Set(story_ids.map((id) => joinedInto.get(id) ?? id))];
      return { event_id: Math.min(...ids), story_ids: ids };
    })
    .filter(({ story_ids }) => story_ids.length > 1);
  return { joins, events };
}
