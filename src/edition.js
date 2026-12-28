// Turns database rows into the input of the email renderer.

/** @param {any} row A row of the story_details view. @returns {import('./email-render.js').Story} */
export function toEmailStory(row) {
  return {
    category: row.category,
    is_update: row.is_update,
    what_changed: row.what_changed,
    is_ai: row.is_ai,
    en: row.content_en,
    ur: row.content_ur,
    image_url: row.image_url,
    published_ms: new Date(row.published_at).getTime(),
    sources: row.sources,
  };
}
