import { CARDS } from './cards.js';
import { list, time } from './columns.js';

export const PAGE_SIZE = 20;

export async function categoryExists(db, id) {
  const { rows } = await db.query('SELECT 1 FROM categories WHERE id = $1', [id]);
  return rows.length > 0;
}

// The newest version of each story, newest story first, as JSON text with the page number in
// front. total counts all matching stories and new_total counts those saved after since, so both
// numbers stay right on every page.
export async function listStories(
  db,
  { category, search, page, region, country, topic, date, sort, ids, since, only },
) {
  // % and _ are wildcards in LIKE, so they are escaped.
  let pattern = null;
  if (search !== null) {
    pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  }
  let createdAfter = null;
  if (only === 'new') {
    createdAfter = since;
  }
  const {
    rows: [{ answer }],
  } = await db.query(
    `WITH matching AS (
       SELECT *
       FROM story_details d
       WHERE d.status = 'active'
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
         )
     ),
     shown AS (
       SELECT
         row_number() OVER (
           ORDER BY
             CASE WHEN $8 = 'important' THEN importance END DESC,
             published_at DESC,
             story_id DESC
         ) AS place,
         m.*
       FROM matching m
       WHERE $10::timestamptz IS NULL OR m.created_at > $10
       ORDER BY place
       LIMIT $11 OFFSET $12
     ),
     countries AS (
       SELECT DISTINCT btrim(s.country) AS country
       FROM stories s
       WHERE $13
         AND s.status = 'active'
         AND s.category = $1
         AND s.country IS NOT NULL
         AND btrim(s.country) <> ''
         AND ($3::text IS NULL OR COALESCE(s.world_region, 'other') = $3)
         AND EXISTS (
           SELECT 1
           FROM story_versions v
           WHERE v.story_id = s.id
         )
     )
     SELECT json_build_object(
       'page', $14::int,
       'page_size', $11::int,
       'total', (SELECT count(*)::int FROM matching),
       'new_total', (SELECT count(*)::int FROM matching WHERE created_at > $9::timestamptz),
       'stories', (
         SELECT ${list(
           `json_build_object(
             'story_id', story_id::int,
             'version', version,
             'category', category,
             'country', country,
             'world_region', world_region,
             'importance', importance,
             'is_ai', is_ai,
             'what_changed', what_changed,
             'created_at', ${time('created_at')},
             'is_update', is_update,
             'topic', topic,
             'content_en', content_en - 'reading',
             'content_ur', content_ur - 'reading',
             'image_url', image_url,
             'published_at', ${time('published_at')},
             'sources', sources
           )`,
           'place',
         )}
         FROM shown
       ),
       'countries', (SELECT ${list('country', 'country')} FROM countries),
       -- Only on the first World page without a filter.
       'cards', CASE WHEN $15 THEN ${CARDS} ELSE '[]' END
     )::text AS answer`,
    [
      category,
      pattern,
      region,
      country,
      topic,
      date,
      ids,
      sort,
      since,
      createdAfter,
      PAGE_SIZE,
      (page - 1) * PAGE_SIZE,
      ids === null && category === 'world',
      page,
      category === 'world' &&
        page === 1 &&
        [search, region, country, topic, date, ids, only].every((value) => value === null),
    ],
  );
  return answer;
}
