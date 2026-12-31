/**
 * Headlines of publishers whose texts may not be used.
 * The same title of one source is shown once.
 * @param {import('./editions.js').Db} db
 * @param {any} filter
 */
export async function headlines(db, { category, region, date, search, page }) {
  const { rows } = await db.query(
    `WITH restricted AS (
       SELECT DISTINCT ON (lower(btrim(s.name)), lower(btrim(a.title)))
         a.id::int,
         a.original_url AS url,
         a.title,
         a.language,
         a.published_at,
         s.name AS source,
         s.ownership AS label,
         CASE WHEN s.show_summary THEN left(a.snippet, 300) END AS summary,
         CASE
           WHEN s.region IN ('pakistan', 'india') THEN 'south-asia'
           WHEN s.region = 'china' THEN 'china-east-asia'
           WHEN s.region IN ('russia', 'ukraine') THEN 'russia-ukraine'
           WHEN s.region = 'america' THEN 'americas'
           WHEN s.region IN ('middle-east', 'europe', 'africa') THEN s.region
           ELSE 'other'
         END AS region
       FROM articles a
       JOIN sources s ON a.source_id = s.id
       WHERE s.ai_mode = 'headline_only'
         AND s.enabled
         AND ($1::text IS NULL OR s.category_hint = $1)
         AND (
           ($2::date IS NULL AND a.published_at >= now() - interval '48 hours')
           OR (
             $2::date IS NOT NULL
             AND (a.published_at AT TIME ZONE 'Asia/Karachi')::date = $2
           )
         )
         AND ($3::text IS NULL OR strpos(lower(a.title), lower($3)) > 0)
       ORDER BY
         lower(btrim(s.name)),
         lower(btrim(a.title)),
         a.published_at DESC,
         a.id DESC
     )
     SELECT *, count(*) OVER ()::int AS total
     FROM restricted
     WHERE ($4::text IS NULL OR region = $4)
     ORDER BY published_at DESC, id DESC
     LIMIT 20 OFFSET $5`,
    [category, date, search, region, (page - 1) * 20],
  );
  return {
    total: rows[0]?.total ?? 0,
    headlines: rows.map(({ total, ...item }) => item),
  };
}
