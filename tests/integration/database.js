import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { applyMigrations } from '../../scripts/lib/migrations.js';

export const MIGRATIONS = new URL('../../database/migrations/', import.meta.url);

/** Starts an empty in-process PostgreSQL. It cannot reach any real database. */
export async function createDatabase() {
  return PGlite.create({ extensions: { pg_trgm } });
}

/** The same, with the schema and the minimum reference data in place. */
export async function createMigratedDatabase() {
  const db = await createDatabase();
  await applyMigrations(
    db,
    decodeURIComponent(MIGRATIONS.pathname).replace(/^\/([A-Za-z]:)/, '$1'),
  );
  await db.exec(`
    INSERT INTO categories
    VALUES ('world', 'World', 'دنیا', 1);
    INSERT INTO sources (
      id, name, feed_url, language, region, category_hint, ai_mode, enabled
    )
    VALUES (
      'test', 'Test Source', 'https://example.com/rss', 'en', 'world', 'world', 'full', true
    );
  `);
  return db;
}
