// Parts of SELECT that more than one query uses. `d` is the view story_details.

/** What a list shows of one story. The long reading version is only on the story page. */
export const SUMMARY = `
  d.story_id::int,
  d.category,
  d.country,
  d.world_region,
  d.published_at,
  d.created_at,
  d.is_update,
  d.image_url,
  d.sources,
  d.is_ai,
  d.importance,
  d.event_id::int,
  d.content_en - 'reading' AS content_en,
  d.content_ur - 'reading' AS content_ur`;

/** Only the newest version of a story that is still open. */
export const NEWEST = `
  d.status = 'active'
  AND d.version = (
    SELECT max(version)
    FROM story_versions
    WHERE story_id = d.story_id
  )`;
