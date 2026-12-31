// Turns database rows into the input of the email renderer.
import { scoreStory } from './rank.js';

/**
 * @param {any} row A row of the story_details view, with read_also.
 * @returns {import('../email/email-render.js').Story}
 */
export function toEmailStory(row) {
  const publishedMs = new Date(row.published_at).getTime();
  return {
    category: row.category,
    country: row.country ?? null,
    world_region: row.world_region ?? null,
    rank: scoreStory({ importance: row.importance, published_ms: publishedMs }, Date.now()),
    is_update: Boolean(row.is_update && row.what_changed),
    what_changed: row.what_changed,
    is_ai: row.is_ai,
    en: row.content_en,
    ur: row.content_ur,
    image_url: row.image_url,
    published_ms: publishedMs,
    sources: row.sources,
    read_also: row.read_also ?? [],
  };
}
