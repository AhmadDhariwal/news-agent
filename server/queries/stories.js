/** @typedef {import('./editions.js').Db} Db */
export const PAGE_SIZE = 20;

/** @param {Db} db @param {string} id */
export async function categoryExists(db, id) {
  const { rows } = await db.query('SELECT 1 FROM categories WHERE id = $1', [id]);
  return rows.length > 0;
}

/**
 * The newest version of each story, newest story first. `total` counts all matching stories and
 * `new_total` those saved after `since`, so both numbers stay right on every page.
 * @param {Db} db
 * @param {any} filter
 */
export async function listStories(
  db,
  { category, search, page, region, country, topic, date, sort, ids, since, only },
) {
  // % and _ are wildcards in LIKE, so they are escaped.
  const pattern = search === null ? null : `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const matching = `
    d.status = 'active'
    AND d.version = (
      SELECT max(v.version)
      FROM story_versions v
      WHERE v.story_id = d.story_id
    )
    AND ($1::text IS NULL OR category = $1)
    AND (
      $2::text IS NULL
      OR concat_ws(
        ' ',
        content_en->>'headline',
        content_en->>'what_happened',
        content_ur->>'headline',
        content_ur->>'what_happened'
      ) ILIKE $2
    )
    AND ($3::text IS NULL OR COALESCE(world_region, 'other') = $3)
    AND ($4::text IS NULL OR lower(country) = lower($4))
    AND ($5::text IS NULL OR topic = $5)
    AND ($6::date IS NULL OR (published_at AT TIME ZONE 'Asia/Karachi')::date = $6)
    AND ($7::int[] IS NULL OR story_id = ANY($7))
    AND (
      $8 <> 'important'
      OR $6::date IS NOT NULL
      OR published_at >= now() - interval '48 hours'
    )`;
  const values = [category, pattern, region, country, topic, date, ids, sort];
  const {
    rows: [counts],
  } = await db.query(
    `SELECT
       count(*)::int AS total,
       (count(*) FILTER (WHERE d.created_at > $9::timestamptz))::int AS new_total
     FROM story_details d
     WHERE ${matching}`,
    [...values, since],
  );
  const { rows: stories } = await db.query(
    `SELECT
       story_id::int,
       version,
       category,
       country,
       world_region,
       importance,
       is_ai,
       what_changed,
       created_at,
       is_update,
       topic,
       content_en - 'reading' AS content_en,
       content_ur - 'reading' AS content_ur,
       image_url,
       published_at,
       sources
     FROM story_details d
     WHERE ${matching}
       AND ($9::timestamptz IS NULL OR d.created_at > $9)
     ORDER BY
       CASE WHEN $8 = 'important' THEN importance END DESC,
       published_at DESC,
       story_id DESC
     LIMIT $10 OFFSET $11`,
    [...values, only === 'new' ? since : null, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  let countries = [];
  if (ids === null && category === 'world') {
    const { rows: countryRows } = await db.query(
      `SELECT DISTINCT btrim(s.country) AS country
       FROM stories s
       WHERE s.status = 'active'
         AND s.category = $1
         AND s.country IS NOT NULL
         AND btrim(s.country) <> ''
         AND ($2::text IS NULL OR COALESCE(s.world_region, 'other') = $2)
         AND EXISTS (
           SELECT 1
           FROM story_versions v
           WHERE v.story_id = s.id
         )
       ORDER BY country`,
      [category, region],
    );
    countries = countryRows.map((r) => r.country);
  }
  return { ...counts, stories, countries };
}
