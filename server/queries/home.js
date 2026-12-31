import { NEWEST, SUMMARY } from './columns.js';

/**
 * Importance and freshness together: a story loses half of its weight in 24 hours.
 * This is the rule of the email (scoreStory in src/rank.js).
 * The limit of 100 days avoids numbers that are too small.
 */
const score = `d.importance * power(0.5, LEAST(100, GREATEST(0,
  extract(epoch FROM now() - d.published_at)::float8 / 86400)))`;

/** @param {import('./editions.js').Db} db @param {number|null} id */
export async function home(db, id) {
  const { rows: editions } = await db.query(
    `SELECT id::int, slot, edition_date::text AS date, sent_at
     FROM editions
     WHERE status = 'sent'
     ORDER BY sent_at DESC, id DESC
     LIMIT 30`,
  );
  const edition = id === null ? editions[0] : editions.find((e) => e.id === id);
  if (id !== null && !edition) return null;
  const totals = await countSections(db);
  if (!edition) {
    return {
      editions,
      edition: null,
      totals,
      stories: onePerEvent(await latestStories(db)),
    };
  }
  const { rows: stories } = await db.query(
    `SELECT
       ${SUMMARY},
       i.position IS NULL AS since_email
     FROM story_details d
     LEFT JOIN edition_items i
       ON i.story_version_id = d.version_id
       AND i.edition_id = $1
     WHERE i.position IS NOT NULL
       OR (
         $2
         AND ${NEWEST}
         AND d.created_at > $3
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
           WHERE ei.edition_id = $1
             AND v.story_id = d.story_id
         )
       )
     ORDER BY
       i.position NULLS LAST,
       ${score} DESC,
       d.published_at DESC,
       d.story_id DESC
     LIMIT 60`,
    [edition.id, id === null, edition.sent_at],
  );
  return { editions, edition, totals, stories: onePerEvent(stories) };
}

/** Between two emails at most this many new stories appear on Today. */
const MOST_SINCE_EMAIL = 5;

/**
 * Removes a story about an event that is already in the list. The first one is more important,
 * so it stays. The stories of an email are always complete here, and Today leaves out the second
 * one of an event.
 * @param {any[]} stories
 */
function onePerEvent(stories) {
  const events = new Set();
  let extra = 0;
  return stories.filter((story) => {
    const inEmail = story.since_email === false;
    if (!inEmail && story.event_id !== null && events.has(story.event_id)) return false;
    if (story.since_email && ++extra > MOST_SINCE_EMAIL) return false;
    events.add(story.event_id);
    return true;
  });
}

/**
 * How many stories each section page has, for the links "All 30 Pakistan stories".
 * @param {import('./editions.js').Db} db
 */
async function countSections(db) {
  const { rows } = await db.query(
    `SELECT category, count(*)::int AS total
     FROM stories s
     WHERE status = 'active'
       AND EXISTS (
         SELECT 1
         FROM story_versions v
         WHERE v.story_id = s.id
       )
     GROUP BY category`,
  );
  return Object.fromEntries(rows.map(({ category, total }) => [category, total]));
}

/**
 * The best 60 saved stories when no email was sent yet. Each section first gets enough recent
 * stories to fill its place on Today, so one busy section cannot push out the others.
 * @param {import('./editions.js').Db} db
 */
async function latestStories(db) {
  const { rows } = await db.query(
    `WITH ranked AS (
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
       WHERE ${NEWEST}
     ),
     chosen AS (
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
     )
     SELECT ${SUMMARY}
     FROM chosen c
     JOIN story_details d ON d.version_id = c.version_id
     ORDER BY c.score DESC, d.published_at DESC, d.story_id DESC`,
  );
  return rows;
}
