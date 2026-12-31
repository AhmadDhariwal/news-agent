import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

// Applies new migration files in order, each in its own transaction, and returns the applied
// file names. Works with both pg and PGlite database clients.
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
