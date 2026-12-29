/** @typedef {import('./editions.js').Db} Db */
export const PAGE_SIZE = 20;

/** @param {Db} db @param {string} id */
export async function categoryExists(db, id) {
  return (await db.query('SELECT 1 FROM categories WHERE id = $1', [id])).rows.length > 0;
}

/**
 * The newest version of each story, newest story first.
 * @param {Db} db
 * @param {any} filter
 */
export async function listStories(db, { category, search, page, region, country, topic, date, sort, ids }) {
  // % and _ are wildcards in LIKE, so they are escaped.
  const pattern = search === null ? null : `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const { rows } = await db.query(
    `SELECT story_id::int, version, category, country, world_region, importance, is_ai, what_changed, created_at,is_update,topic,content_en - 'reading' AS content_en, content_ur - 'reading' AS content_ur, image_url, published_at, sources,
            count(*) OVER ()::int AS total
     FROM story_details d
     WHERE d.status = 'active' AND version = (SELECT max(v.version) FROM story_versions v WHERE v.story_id = d.story_id)
       AND ($1::text IS NULL OR category = $1)
       AND ($2::text IS NULL OR concat_ws(' ', content_en->>'headline', content_en->>'what_happened', content_ur->>'headline', content_ur->>'what_happened') ILIKE $2)
       AND ($5::text IS NULL OR COALESCE(world_region, 'other') = $5)
       AND ($6::text IS NULL OR lower(country) = lower($6))
       AND ($7::text IS NULL OR topic = $7)
       AND ($8::date IS NULL OR (published_at AT TIME ZONE 'Asia/Karachi')::date = $8)
       AND ($9::int[] IS NULL OR story_id = ANY($9))
       AND ($10 <> 'important' OR $8::date IS NOT NULL OR published_at >= now() - interval '48 hours')
     ORDER BY CASE WHEN $10 = 'important' THEN importance END DESC, published_at DESC, story_id DESC LIMIT $3 OFFSET $4`,
    [category, pattern, PAGE_SIZE, (page - 1) * PAGE_SIZE, region, country, topic, date, ids, sort],
  );
  let countries = [];
  if (ids === null && category === 'world') {
    const { rows: countryRows } = await db.query(
      `SELECT DISTINCT btrim(s.country) AS country
       FROM stories s
       WHERE s.status = 'active' AND s.category = $1
         AND s.country IS NOT NULL AND btrim(s.country) <> ''
         AND ($2::text IS NULL OR COALESCE(s.world_region, 'other') = $2)
         AND EXISTS (SELECT 1 FROM story_versions v WHERE v.story_id = s.id)
       ORDER BY country`,
      [category, region],
    );
    countries = countryRows.map((r) => r.country);
  }
  return { total: rows[0]?.total ?? 0, stories: rows.map(({ total, ...story }) => story), countries };
}
