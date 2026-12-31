import assert from 'node:assert/strict';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyMigrations } from '../../scripts/lib/migrations.js';
import { createDatabase, createMigratedDatabase, MIGRATIONS } from './database.js';

let db;
before(async () => {
  db = await createMigratedDatabase();
});
after(() => db.close());

const addArticle = (url, title = 'Title') =>
  db.query(
    `INSERT INTO articles (
       source_id,
       original_url,
       canonical_url,
       title,
       title_norm,
       language,
       published_at
     )
     VALUES ('test', $1, $1, $2, lower($2), 'en', now())
     ON CONFLICT (canonical_url) DO NOTHING
     RETURNING id`,
    [url, title],
  );

test('migrations run once, are safe to repeat and refuse edited files', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'news-agent-'));
  const fresh = await createDatabase();
  try {
    await cp(fileURLToPath(MIGRATIONS), dir, { recursive: true });
    assert.ok((await applyMigrations(fresh, dir)).includes('001_init.sql'));
    assert.deepEqual(await applyMigrations(fresh, dir), []);
    await writeFile(path.join(dir, '999_broken.sql'), 'CREATE TABLE half (id int); SELECT nope;');
    await assert.rejects(applyMigrations(fresh, dir));
    assert.equal((await fresh.query(`SELECT to_regclass('half') AS t`)).rows[0].t, null);
    await rm(path.join(dir, '999_broken.sql'));
    await writeFile(path.join(dir, '001_init.sql'), 'SELECT 1;');
    await assert.rejects(applyMigrations(fresh, dir), /was changed after/);
  } finally {
    await fresh.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the same article is stored once', async () => {
  assert.equal((await addArticle('https://example.com/1')).rows.length, 1);
  assert.equal((await addArticle('https://example.com/1')).rows.length, 0);
});

test('two runs claiming one edition: exactly one wins', async () => {
  const claims = await Promise.all(
    [1, 2].map(() => db.query(`SELECT claim_edition('2026-12-28', '10:00') AS id`)),
  );
  assert.equal(claims.filter((c) => c.rows[0].id !== null).length, 1);
});

test('a finished edition cannot be claimed, a pending one can', async () => {
  await db.query(`UPDATE editions SET status = 'sent', sent_at = now() WHERE slot = '10:00'`);
  assert.equal(
    (await db.query(`SELECT claim_edition('2026-12-28', '10:00') AS id`)).rows[0].id,
    null,
  );
  await db.query(`INSERT INTO editions (edition_date, slot) VALUES ('2026-12-28', '11:00')`);
  assert.notEqual(
    (await db.query(`SELECT claim_edition('2026-12-28', '11:00') AS id`)).rows[0].id,
    null,
  );
});

test('AI requests stop at the cap', async () => {
  const ids = [];
  for (let i = 0; i < 4; i += 1) {
    ids.push((await db.query(`SELECT reserve_ai_request('test', 'model', 3) AS id`)).rows[0].id);
  }
  assert.equal(ids.filter((id) => id !== null).length, 3);
  assert.equal(ids[3], null);
});

test('source links survive when the article is deleted', async () => {
  const story = (
    await db.query(
      `INSERT INTO stories (category, importance, headline) VALUES ('world', 5, 'H') RETURNING id`,
    )
  ).rows[0].id;
  const version = (
    await db.query(
      `INSERT INTO story_versions (story_id, version, content_en, is_ai, published_at)
       VALUES ($1, 1, '{}', false, now())
       RETURNING id`,
      [story],
    )
  ).rows[0].id;
  await db.query(`UPDATE articles SET story_id = $1`, [story]);
  await db.query(
    `INSERT INTO story_sources SELECT $1, original_url, 'Test Source', title FROM articles`,
    [version],
  );
  await db.query('DELETE FROM articles');
  assert.equal(
    (await db.query('SELECT url FROM story_sources WHERE story_version_id = $1', [version])).rows[0]
      .url,
    'https://example.com/1',
  );
});

test('unsafe rows are rejected by the database', async () => {
  await assert.rejects(addArticle('javascript:alert(1)'));
  await assert.rejects(db.query(`UPDATE sources SET ai_mode = 'disabled' WHERE id = 'test'`));
});
