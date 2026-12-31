import { list, time } from './columns.js';

// All sources as JSON text. Error texts stay in the database, because they can contain internal
// details.
export async function listSources(db) {
  const {
    rows: [{ answer }],
  } = await db.query(
    `SELECT json_build_object(
       'sources',
       ${list(
         `json_build_object(
           'id', id,
           'name', name,
           'publisher', COALESCE(publisher, id),
           'feed_url', feed_url,
           'language', language,
           'region', region,
           'category', category_hint,
           'ai_mode', ai_mode,
           'show_summary', show_summary,
           'ownership', ownership,
           'enabled', enabled,
           'consecutive_failures', consecutive_failures,
           'last_success_at', ${time('last_success_at')}
         )`,
         'enabled DESC, name',
       )}
     )::text AS answer
     FROM sources`,
  );
  return answer;
}
