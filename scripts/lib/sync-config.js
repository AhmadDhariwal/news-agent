import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * @param {import('./migrations.js').Db} db
 * @param {string} key
 * @param {unknown} value
 */
export async function saveSetting(db, key, value) {
  await db.query(
    `INSERT INTO settings (key, value) VALUES ($1, $2::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

/**
 * Copies config/ into the database. Failure counters and poem history are kept.
 * A source that was removed from the file is switched off, because old articles refer to it.
 * @param {import('./migrations.js').Db} db
 * @param {string} dir
 */
export async function syncConfig(db, dir) {
  const read = (/** @type {string} */ name) => readFile(path.join(dir, `${name}.json`), 'utf8');
  const [categories, sources, settings, poems] = await Promise.all(['categories', 'sources', 'settings', 'poems'].map(read));
  await db.exec('BEGIN');
  try {
    await db.query(
      `INSERT INTO categories SELECT * FROM jsonb_populate_recordset(NULL::categories, $1::jsonb)
       ON CONFLICT (id) DO UPDATE SET name_en = EXCLUDED.name_en, name_ur = EXCLUDED.name_ur, sort_order = EXCLUDED.sort_order`,
      [categories],
    );
    await db.query('UPDATE sources SET enabled = false WHERE id NOT IN (SELECT value->>\'id\' FROM jsonb_array_elements($1::jsonb))', [sources]);
    await db.query(
      `INSERT INTO sources (id, name, feed_url, language, region, category_hint, trust_weight, ai_mode, enabled, publisher, show_summary)
       SELECT id, name, feed_url, language, region, category_hint, trust_weight, ai_mode, enabled, publisher, COALESCE(show_summary, false)
       FROM jsonb_populate_recordset(NULL::sources, $1::jsonb)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, feed_url = EXCLUDED.feed_url, language = EXCLUDED.language,
         region = EXCLUDED.region, category_hint = EXCLUDED.category_hint, trust_weight = EXCLUDED.trust_weight,
         ai_mode = EXCLUDED.ai_mode, enabled = EXCLUDED.enabled, publisher = EXCLUDED.publisher, show_summary = EXCLUDED.show_summary`,
      [sources],
    );
    await db.query(
      `INSERT INTO settings (key, value) SELECT key, value FROM jsonb_each($1::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now() WHERE settings.value <> EXCLUDED.value`,
      [settings],
    );
    // Editions before this time are not reported as missed. It moves on until the first real run,
    // which may still send the edition of the current hour.
    await db.query(
      `INSERT INTO settings (key, value) VALUES ('installed_at', to_jsonb(now() - interval '59 minutes'))
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value WHERE NOT EXISTS (SELECT 1 FROM run_log WHERE mode = 'scheduled')`,
    );
    await db.query(
      `INSERT INTO poems (poet, title, body, language, source_url)
       SELECT poet, title, body, language, source_url FROM jsonb_populate_recordset(NULL::poems, $1::jsonb)
       ON CONFLICT (body) DO UPDATE SET poet = EXCLUDED.poet, title = EXCLUDED.title, source_url = EXCLUDED.source_url`,
      [poems],
    );
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
}
