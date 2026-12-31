import { CARDS } from './cards.js';
import { list, NEWEST, SUMMARY_FIELDS, time } from './columns.js';

// Importance and freshness together: a story loses half of its weight in 24 hours.
// This is the rule of the email (scoreStory in src/editions/rank.js).
// The limit of 100 days avoids numbers that are too small.
const score = `d.importance * power(0.5, LEAST(100, GREATEST(0,
  extract(epoch FROM now() - d.published_at)::float8 / 86400)))`;

// Between two emails at most this many new stories appear on Today.
const MOST_SINCE_EMAIL = 5;

const EDITION = `json_build_object(
  'id', e.id::int,
  'slot', e.slot,
  'date', e.edition_date::text,
  'sent_at', ${time('e.sent_at')}
)`;

// The Today page for the latest sent edition (id is null) or one of the newest 30 editions, as JSON
// text in one query. Returns null for an unknown edition.
//
// Without a sent edition it shows the best 60 saved stories. Each section first gets enough recent
// stories to fill its place on Today, so one busy section cannot push out the others.
//
// A story about an event that is already in the list is left out. The first one is more important,
// so it stays. The stories of an email are always complete, and at most MOST_SINCE_EMAIL stories
// saved after the email are added.
export async function home(db, id) {
  const { rows } = await db.query(
    `WITH sent AS (
       SELECT
         row_number() OVER (ORDER BY sent_at DESC, id DESC) AS place,
         id,
         slot,
         edition_date,
         sent_at
       FROM editions
       WHERE status = 'sent'
       ORDER BY place
       LIMIT 30
     ),
     chosen AS (
       SELECT *
       FROM sent
       WHERE ($1::int IS NULL AND place = 1) OR id = $1
     ),
     totals AS (
       SELECT category, count(*)::int AS total
       FROM stories s
       WHERE status = 'active'
         AND EXISTS (
           SELECT 1
           FROM story_versions v
           WHERE v.story_id = s.id
         )
       GROUP BY category
     ),
     of_edition AS (
       SELECT
         row_number() OVER (
           ORDER BY
             i.position NULLS LAST,
             ${score} DESC,
             d.published_at DESC,
             d.story_id DESC
         ) AS place,
         i.position IS NULL AS since_email,
         d.*
       FROM chosen e
       CROSS JOIN story_details d
       LEFT JOIN edition_items i
         ON i.story_version_id = d.version_id
         AND i.edition_id = e.id
       WHERE i.position IS NOT NULL
         OR (
           $1::int IS NULL
           AND ${NEWEST}
           AND d.created_at > e.sent_at
           AND d.importance >= 6
           AND NOT EXISTS (
             SELECT 1
             FROM edition_items ei
             WHERE ei.story_version_id = d.version_id
           )
           AND NOT EXISTS (
             SELECT 1
             FROM edition_items ei
             JOIN story_versions v ON v.id = ei.story_version_id
             WHERE ei.edition_id = e.id
               AND v.story_id = d.story_id
           )
         )
       ORDER BY place
       LIMIT 60
     ),
     ranked AS (
       SELECT
         d.version_id,
         d.category,
         d.published_at,
         ${score} AS score,
         row_number() OVER (
           PARTITION BY d.category
           ORDER BY ${score} DESC, d.published_at DESC, d.story_id DESC
         ) AS place
       FROM story_details d
       WHERE $1::int IS NULL
         AND NOT EXISTS (SELECT 1 FROM chosen)
         AND ${NEWEST}
     ),
     best AS (
       SELECT version_id, score
       FROM ranked
       ORDER BY
         (
           published_at >= now() - interval '48 hours'
           AND place <= CASE
             WHEN category IN ('pakistan', 'world') THEN 11
             ELSE 5
           END
         ) DESC,
         score DESC,
         published_at DESC
       LIMIT 60
     ),
     latest AS (
       SELECT
         row_number() OVER (
           ORDER BY b.score DESC, d.published_at DESC, d.story_id DESC
         ) AS place,
         NULL::boolean AS since_email,
         d.*
       FROM best b
       JOIN story_details d ON d.version_id = b.version_id
     ),
     listed AS (
       SELECT
         s.*,
         s.event_id IS NULL
           OR row_number() OVER (PARTITION BY s.event_id ORDER BY s.place) = 1 AS first_of_event
       FROM (
         SELECT * FROM of_edition
         UNION ALL
         SELECT * FROM latest
       ) s
     ),
     counted AS (
       SELECT
         l.*,
         row_number() OVER (
           PARTITION BY l.since_email IS TRUE AND l.first_of_event
           ORDER BY l.place
         ) AS extra
       FROM listed l
     )
     SELECT json_build_object(
       'editions', (SELECT ${list(EDITION, 'e.place')} FROM sent e),
       'edition', (SELECT ${EDITION} FROM chosen e),
       'totals', (
         SELECT COALESCE(json_object_agg(category, total ORDER BY category), '{}')
         FROM totals
       ),
       'stories', (
         SELECT ${list(
           `CASE
             WHEN d.since_email IS NULL THEN json_build_object(${SUMMARY_FIELDS})
             ELSE json_build_object(${SUMMARY_FIELDS}, 'since_email', d.since_email)
           END`,
           'd.place',
         )}
         FROM counted d
         WHERE d.since_email IS FALSE
           OR (d.first_of_event AND (d.since_email IS NULL OR d.extra <= ${MOST_SINCE_EMAIL}))
       ),
       -- Only for the newest page: an older edition shows what was in it.
       'cards', CASE WHEN $1::int IS NULL THEN ${CARDS} ELSE '[]' END
     )::text AS answer
     WHERE $1::int IS NULL OR EXISTS (SELECT 1 FROM chosen)`,
    [id],
  );
  return rows[0]?.answer ?? null;
}
