import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncConfig } from '../../scripts/lib/sync-config.js';
import { createMigratedDatabase } from './database.js';

const CONFIG = fileURLToPath(new URL('../../config/', import.meta.url));

test('config sync is repeatable, keeps history and switches removed sources off', async () => {
  const db = await createMigratedDatabase();
  const dir = await mkdtemp(path.join(tmpdir(), 'news-agent-'));
  const one = async (sql) => (await db.query(sql)).rows[0];
  try {
    await cp(CONFIG, dir, { recursive: true });
    await syncConfig(db, dir);
    assert.equal((await one(`SELECT enabled FROM sources WHERE id = 'test'`)).enabled, false);
    assert.ok((await one('SELECT count(*)::int AS n FROM poems')).n >= 30);

    await db.exec(`INSERT INTO run_log (run_key, mode) VALUES ('first-real-run', 'scheduled')`);
    const installed = (await one(`SELECT value FROM settings WHERE key = 'installed_at'`)).value;
    await db.exec(`UPDATE sources SET consecutive_failures = 3 WHERE id = 'geo'; UPDATE poems SET last_used_on = '2026-12-01'`);
    const sources = JSON.parse(await readFile(path.join(dir, 'sources.json'), 'utf8'));
    await writeFile(path.join(dir, 'sources.json'), JSON.stringify(sources.filter((s) => s.id !== 'dawn')));
    await syncConfig(db, dir);

    assert.equal((await one(`SELECT enabled FROM sources WHERE id = 'dawn'`)).enabled, false);
    assert.equal((await one(`SELECT consecutive_failures AS n FROM sources WHERE id = 'geo'`)).n, 3);
    assert.equal((await one('SELECT count(*)::int AS n FROM poems WHERE last_used_on IS NULL')).n, 0);
    assert.equal((await one(`SELECT value FROM settings WHERE key = 'installed_at'`)).value, installed);
  } finally {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
