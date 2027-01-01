import { list, time } from './columns.js';

// Headlines of publishers whose texts may not be used, as JSON text with the page number in front.
// The same title of one source is shown once.
export async function headlines(db, { category, region, date, search, page, pageSize }) {
  const {
    rows: [{ answer }],
  } = await db.query(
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
     ),
     chosen AS (
       SELECT *
       FROM restricted
       WHERE ($4::text IS NULL OR region = $4)
     ),
     shown AS (
       SELECT row_number() OVER (ORDER BY published_at DESC, id DESC) AS place, *
       FROM chosen
       ORDER BY place
       LIMIT $7 OFFSET $5
     )
     SELECT json_build_object(
       'page', $6::int,
       'page_size', $7::int,
       -- As before: a page after the last one says 0.
       'total', CASE
         WHEN EXISTS (SELECT 1 FROM shown) THEN (SELECT count(*)::int FROM chosen)
         ELSE 0
       END,
       'headlines', (
         SELECT ${list(
           `json_build_object(
             'id', id,
             'url', url,
             'title', title,
             'language', language,
             'published_at', ${time('published_at')},
             'source', source,
             'label', label,
             'summary', summary,
             'region', region
           )`,
           'place',
         )}
         FROM shown
       )
     )::text AS answer`,
    [category, date, search, region, (page - 1) * pageSize, page, pageSize],
  );
  return answer;
}
