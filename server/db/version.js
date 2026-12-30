export const OLDER_DATABASE_MESSAGE =
  'The database is older than this website. Deploy the news system first.';

const REQUIRED_COLUMNS = [
  ['stories', 'country'],
  ['stories', 'world_region'],
  ['stories', 'topic'],
  ['stories', 'event_id'],
  ['stories', 'merged_into'],
  ['story_sources', 'label'],
  ['edition_items', 'read_also'],
  ['sources', 'ownership'],
];

/**
 * Verifies that migration 004 columns exist before the read-only server starts serving requests.
 * @param {import('./queries/editions.js').Db} db
 */
export async function checkSchema(db) {
  const { rows } = await db.query(
    `SELECT table_name, column_name
     FROM information_schema.columns
     WHERE table_schema = 'public'
       AND (
         (table_name = 'stories' AND column_name IN ('country', 'world_region', 'topic', 'event_id', 'merged_into'))
         OR (table_name = 'story_sources' AND column_name = 'label')
         OR (table_name = 'edition_items' AND column_name = 'read_also')
         OR (table_name = 'sources' AND column_name = 'ownership')
       )`,
  );
  const present = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
  for (const [table, column] of REQUIRED_COLUMNS) {
    if (!present.has(`${table}.${column}`)) {
      const error = new Error(OLDER_DATABASE_MESSAGE);
      error.name = 'OlderDatabaseError';
      throw error;
    }
  }
}
