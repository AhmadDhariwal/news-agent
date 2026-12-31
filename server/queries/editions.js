import { readFile } from 'node:fs/promises';
import { toEmailStory } from '../../src/editions/edition.js';
import { renderEmail } from '../../src/email/email-render.js';

/** @typedef {{ query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> }} Db */

export const PAGE_SIZE = 20;
const EDITION = `
  e.id::int,
  to_char(e.edition_date, 'YYYY-MM-DD') AS date,
  e.slot,
  e.status,
  e.sent_at`;

/** @param {Db} db @param {number} page */
export async function listEditions(db, page, date = null) {
  const { rows } = await db.query(
    `SELECT
       ${EDITION},
       (SELECT count(*)::int FROM edition_items i WHERE i.edition_id = e.id) AS story_count,
       lead.content_en ->> 'headline' AS headline_en,
       lead.content_ur ->> 'headline' AS headline_ur
     FROM editions e
     LEFT JOIN LATERAL (
       SELECT v.content_en, v.content_ur
       FROM edition_items i
       JOIN story_versions v ON v.id = i.story_version_id
       WHERE i.edition_id = e.id
       ORDER BY i.position
       LIMIT 1
     ) lead ON true
     WHERE e.status = 'sent'
       AND ($3::date IS NULL OR e.edition_date = $3)
     ORDER BY e.edition_date DESC, e.slot DESC
     LIMIT $1 OFFSET $2`,
    [PAGE_SIZE, (page - 1) * PAGE_SIZE, date],
  );
  return rows;
}

/** @param {Db} db @param {number} id @returns {Promise<any | null>} */
export async function getEdition(db, id) {
  const {
    rows: [edition],
  } = await db.query(
    `SELECT
       ${EDITION},
       e.headlines,
       (
         SELECT jsonb_build_object(
           'poet', p.poet,
           'title', p.title,
           'body', p.body,
           'source_url', p.source_url
         )
         FROM poems p
         WHERE p.id = e.poem_id
       ) AS poem
     FROM editions e
     WHERE e.id = $1
       AND e.status = 'sent'`,
    [id],
  );
  if (!edition) return null;
  const { rows: stories } = await db.query(
    `SELECT
       d.story_id::int,
       d.version,
       d.category,
       d.country,
       d.world_region,
       d.importance,
       d.is_update,
       d.what_changed,
       d.is_ai,
       d.content_en - 'reading' AS content_en,
       d.content_ur - 'reading' AS content_ur,
       d.created_at,
       d.image_url,
       d.published_at,
       d.sources,
       d.text_source,
       i.read_also
     FROM edition_items i
     JOIN story_details d ON d.version_id = i.story_version_id
     WHERE i.edition_id = $1
     ORDER BY i.position`,
    [id],
  );
  return { ...edition, stories };
}

/** Builds the email of an edition again. @param {Db} db @param {any} edition From getEdition. */
export async function renderEdition(db, edition) {
  const template = await readFile(
    new URL('../../templates/newsletter.html', import.meta.url),
    'utf8',
  );
  const { rows: categories } = await db.query(
    `SELECT id, name_en, name_ur
     FROM categories
     ORDER BY sort_order`,
  );
  return renderEmail(
    {
      date: edition.date,
      slot: edition.slot,
      is_test: false,
      categories,
      stories: edition.stories.map(toEmailStory),
      headlines: edition.headlines,
      poem: edition.poem,
    },
    template,
  );
}
