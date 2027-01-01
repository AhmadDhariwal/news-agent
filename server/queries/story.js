import { list, NEWEST, SUMMARY, time } from './columns.js';

// Returns one story with its earlier versions and related stories on the same event as JSON text,
// or null. A joined story leads to its main story.
export async function story(db, id) {
  const { rows } = await db.query(
    `WITH item AS (
       SELECT d.*, coalesce(i.read_also, '[]') AS read_also
       FROM story_details d
       LEFT JOIN edition_items i ON i.story_version_id = d.version_id
       WHERE d.story_id = (
         SELECT coalesce(merged_into, id)
         FROM stories
         WHERE id = $1
       )
       ORDER BY d.version DESC
       LIMIT 1
     )
     SELECT json_build_object(
       'story_id', item.story_id::int,
       'category', item.category,
       'country', item.country,
       'world_region', item.world_region,
       'published_at', ${time('item.published_at')},
       'created_at', ${time('item.created_at')},
       'is_update', item.is_update,
       'image_url', item.image_url,
       'sources', item.sources,
       'is_ai', item.is_ai,
       'content_en', item.content_en,
       'content_ur', item.content_ur,
       'what_changed', item.what_changed,
       'read_also', item.read_also,
       'earlier', (
         SELECT ${list(SUMMARY, 'd.version DESC')}
         FROM (
           SELECT *
           FROM story_details
           WHERE story_id = item.story_id
           ORDER BY version DESC
           OFFSET 1
         ) d
       ),
       'related', (
         SELECT ${list(SUMMARY, 'd.place')}
         FROM (
           SELECT row_number() OVER (ORDER BY d.published_at DESC) AS place, d.*
           FROM story_details d
           WHERE d.event_id = (SELECT event_id FROM stories WHERE id = item.story_id)
             AND d.story_id <> item.story_id
             AND ${NEWEST}
           ORDER BY place
           LIMIT 5
         ) d
       )
     )::text AS answer
     FROM item`,
    [id],
  );
  return rows[0]?.answer ?? null;
}
