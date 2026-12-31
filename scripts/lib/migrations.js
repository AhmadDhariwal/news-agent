import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * The small part of a database client that migrations need.
 * Both the pg and the PGlite client can provide it.
 * @typedef {object} Db
 * @property {(sql: string, params?: unknown[]) => Promise<{ rows: any[] }>} query
 * @property {(sql: string) => Promise<unknown>} exec Runs several statements at once.
 */

/**
 * Applies new migration files in order, each in its own transaction.
 * @param {Db} db
 * @param {string} dir
 * @returns {Promise<string[]>} Names of the files applied in this run.
 */
export async function applyMigrations(db, dir) {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
  const files = (await readdir(dir)).filter((name) => /^\d{3}_.+\.sql$/.test(name)).sort();
  const applied = [];

  for (const name of files) {
    const sql = (await readFile(path.join(dir, name), 'utf8')).replace(/\r\n/g, '\n');
    const checksum = createHash('sha256').update(sql).digest('hex');
    await db.exec('BEGIN');
    try {
      await db.query(`SELECT pg_advisory_xact_lock(hashtext('news-agent-migrations'))`);
      const { rows } = await db.query('SELECT checksum FROM schema_migrations WHERE name = $1', [
        name,
      ]);
      if (rows.length === 0) {
        await db.exec(sql);
        await db.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [
          name,
          checksum,
        ]);
        applied.push(name);
      } else if (rows[0].checksum !== checksum) {
        throw new Error(
          `Migration ${name} was changed after it was applied. Add a new file instead.`,
        );
      }
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
  }
  return applied;
}
