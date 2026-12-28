/** Error texts stay in the database, because they can contain internal details. @param {import('./editions.js').Db} db */
export async function listSources(db) {
  const { rows } = await db.query(
    `SELECT id, name, feed_url, language, region, category_hint AS category, ai_mode, enabled, consecutive_failures, last_success_at
     FROM sources ORDER BY enabled DESC, name`,
  );
  return rows;
}
