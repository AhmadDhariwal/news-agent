// Parts of SELECT that more than one query uses. `d` is the view story_details.
// PostgreSQL writes the whole answer as JSON text, so the program does not read every row and
// write it again. The keys keep the order of the earlier answers.

// A time as JavaScript writes it: 2026-12-31T05:20:00.123Z. JSON null stays null.
export const time = (column) =>
  `to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

// A JSON list of the rows of a query, in the order of `order`. An empty list is [].
export const list = (item, order) => `COALESCE(json_agg(${item} ORDER BY ${order}), '[]')`;

// What a list shows of one story. The long reading version is only on the story page.
export const SUMMARY_FIELDS = `
  'story_id', d.story_id::int,
  'category', d.category,
  'country', d.country,
  'world_region', d.world_region,
  'published_at', ${time('d.published_at')},
  'created_at', ${time('d.created_at')},
  'is_update', d.is_update,
  'image_url', d.image_url,
  'sources', d.sources,
  'is_ai', d.is_ai,
  'importance', d.importance,
  'event_id', d.event_id::int,
  'content_en', d.content_en - 'reading',
  'content_ur', d.content_ur - 'reading'`;
export const SUMMARY = `json_build_object(${SUMMARY_FIELDS})`;

// Only the newest version of a story that is still open.
export const NEWEST = `
  d.status = 'active'
  AND d.version = (
    SELECT max(version)
    FROM story_versions
    WHERE story_id = d.story_id
  )`;
