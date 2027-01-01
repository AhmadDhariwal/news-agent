import { readFile } from 'node:fs/promises';
import { list, time } from './columns.js';

export const PAGE_SIZE = 20;
const EDITION = `
  'id', e.id::int,
  'date', to_char(e.edition_date, 'YYYY-MM-DD'),
  'slot', e.slot,
  'status', e.status,
  'sent_at', ${time('e.sent_at')}`;

// One page of sent editions as JSON text, with the page number in front.
export async function listEditions(db, page, date = null) {
  const {
    rows: [{ answer }],
  } = await db.query(
    `WITH shown AS (
       SELECT
         row_number() OVER (ORDER BY e.edition_date DESC, e.slot DESC) AS place,
         e.id,
         e.edition_date,
         e.slot,
         e.status,
         e.sent_at
       FROM editions e
       WHERE e.status = 'sent'
         AND ($3::date IS NULL OR e.edition_date = $3)
       ORDER BY place
       LIMIT $1 OFFSET $2
     )
     SELECT json_build_object(
       'page', $4::int,
       'page_size', $1::int,
       'editions', ${list(
         `json_build_object(
           ${EDITION},
           'story_count', (SELECT count(*)::int FROM edition_items i WHERE i.edition_id = e.id),
           'headline_en', lead.content_en ->> 'headline',
           'headline_ur', lead.content_ur ->> 'headline'
         )`,
         'e.place',
       )}
     )::text AS answer
     FROM shown e
     LEFT JOIN LATERAL (
       SELECT v.content_en, v.content_ur
       FROM edition_items i
       JOIN story_versions v ON v.id = i.story_version_id
       WHERE i.edition_id = e.id
       ORDER BY i.position
       LIMIT 1
     ) lead ON true`,
    [PAGE_SIZE, (page - 1) * PAGE_SIZE, date, page],
  );
  return answer;
}

// One sent edition with its ordered stories as JSON text, or null when not found.
export async function getEdition(db, id) {
  const { rows } = await db.query(
    `SELECT json_build_object(
       ${EDITION},
       'headlines', e.headlines,
       'poem', (
         SELECT jsonb_build_object(
           'poet', p.poet,
           'title', p.title,
           'body', p.body,
           'source_url', p.source_url
         )
         FROM poems p
         WHERE p.id = e.poem_id
       ),
       'stories', (
         SELECT ${list(
           `json_build_object(
             'story_id', d.story_id::int,
             'version', d.version,
             'category', d.category,
             'country', d.country,
             'world_region', d.world_region,
             'importance', d.importance,
             'is_update', d.is_update,
             'what_changed', d.what_changed,
             'is_ai', d.is_ai,
             'content_en', d.content_en - 'reading',
             'content_ur', d.content_ur - 'reading',
             'created_at', ${time('d.created_at')},
             'image_url', d.image_url,
             'published_at', ${time('d.published_at')},
             'sources', d.sources,
             'text_source', d.text_source,
             'read_also', i.read_also
           )`,
           'i.position',
         )}
         FROM edition_items i
         JOIN story_details d ON d.version_id = i.story_version_id
         WHERE i.edition_id = e.id
       )
     )::text AS answer
     FROM editions e
     WHERE e.id = $1
       AND e.status = 'sent'`,
    [id],
  );
  return rows[0]?.answer ?? null;
}

// Rebuilds the HTML email for the JSON text returned by getEdition. Only the local preview needs
// the email code, so the program at Cloudflare does not load it.
export async function renderEdition(db, answer) {
  const edition = JSON.parse(answer);
  const [{ toEmailStory }, { renderEmail }, template] = await Promise.all([
    import('../../src/editions/edition.js'),
    import('../../src/email/email-render.js'),
    readFile(new URL('../../templates/newsletter.html', import.meta.url), 'utf8'),
  ]);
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
