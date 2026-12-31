import { NEWEST, SUMMARY } from './columns.js';

/**
 * One story with its earlier versions and the other stories about the same event.
 * @param {import('./editions.js').Db} db
 * @param {number} id
 */
export async function story(db, id) {
  const {
    rows: [item],
  } = await db.query(
    `SELECT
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
       d.content_en,
       d.content_ur,
       d.what_changed,
       coalesce(i.read_also, '[]') AS read_also
     FROM story_details d
     LEFT JOIN edition_items i ON i.story_version_id = d.version_id
     WHERE d.story_id = (
       SELECT coalesce(merged_into, id)
       FROM stories
       WHERE id = $1
     )
     ORDER BY d.version DESC
     LIMIT 1`,
    [id],
  );
  if (!item) return null;
  const { rows: earlier } = await db.query(
    `SELECT ${SUMMARY}
     FROM story_details d
     WHERE d.story_id = $1
     ORDER BY d.version DESC
     OFFSET 1`,
    [item.story_id],
  );
  const { rows: related } = await db.query(
    `SELECT ${SUMMARY}
     FROM story_details d
     WHERE d.event_id = (SELECT event_id FROM stories WHERE id = $1)
       AND d.story_id <> $1
       AND ${NEWEST}
     ORDER BY d.published_at DESC
     LIMIT 5`,
    [item.story_id],
  );
  return { ...item, earlier, related };
}
