/** @typedef {import('./editions.js').Db} Db */
export const PAGE_SIZE = 20;

/** @param {Db} db @param {string} id */
export async function categoryExists(db, id) {
  return (await db.query('SELECT 1 FROM categories WHERE id = $1', [id])).rows.length > 0;
}

/**
 * The newest version of each story, newest story first.
 * @param {Db} db
 * @param {{ category: string | null, search: string | null, page: number }} filter
 */
export async function listStories(db, { category, search, page }) {
  // % and _ are wildcards in LIKE, so they are escaped.
  const pattern = search === null ? null : `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const { rows } = await db.query(
    `SELECT story_id::int, version, category, country, world_region, importance, is_ai, what_changed, content_en, content_ur, image_url, published_at, sources,
            count(*) OVER ()::int AS total
     FROM story_details d
     WHERE d.status = 'active' AND version = (SELECT max(v.version) FROM story_versions v WHERE v.story_id = d.story_id)
       AND ($1::text IS NULL OR category = $1)
       AND ($2::text IS NULL OR concat_ws(' ', content_en->>'headline', content_en->>'what_happened', content_ur->>'headline', content_ur->>'what_happened') ILIKE $2)
     ORDER BY published_at DESC, story_id DESC LIMIT $3 OFFSET $4`,
    [category, pattern, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  return { total: rows[0]?.total ?? 0, stories: rows.map(({ total, ...story }) => story) };
}
