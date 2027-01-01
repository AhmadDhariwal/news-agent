import assert from 'node:assert/strict';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyMigrations } from '../../scripts/lib/migrations.js';
import { syncConfig } from '../../scripts/lib/sync-config.js';
import { createDatabase, createMigratedDatabase, MIGRATIONS } from './database.js';

const CONFIG = fileURLToPath(new URL('../../config/', import.meta.url));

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

test('migration 006 applies cleanly on a database with existing data', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'news-agent-006-'));
  const existing = await createDatabase();
  const srcDir = fileURLToPath(MIGRATIONS);
  try {
    // Apply only migrations 001 through 005 to simulate the live database before 006.
    for (const file of [
      '001_init.sql',
      '002_pipeline.sql',
      '003_improvements.sql',
      '004_next_phase.sql',
      '005_better_news.sql',
    ]) {
      await cp(path.join(srcDir, file), path.join(dir, file));
    }
    await applyMigrations(existing, dir);

    // Seed existing categories, sources, articles, stories, versions, editions and items.
    await existing.exec(`
      INSERT INTO categories
      VALUES ('pakistan', 'Pakistan', 'پاکستان', 1), ('world', 'World', 'دنیا', 2);
      INSERT INTO sources (
        id, name, feed_url, language, region, category_hint, ai_mode, enabled, show_summary
      )
      VALUES
        ('geo', 'Geo News', 'https://www.geo.tv/rss/1/1', 'en', 'pakistan', 'pakistan', 'full', true, false),
        ('bbc-world', 'BBC World', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'en', 'world', 'world', 'headline_only', true, true),
        ('npr', 'NPR', 'https://feeds.npr.org/1001/rss.xml', 'en', 'world', 'world', 'headline_only', true, false);
      INSERT INTO stories (category, importance, headline)
      VALUES ('pakistan', 7, 'Existing story before 006');
      INSERT INTO story_versions (story_id, version, content_en, is_ai, published_at)
      VALUES (1, 1, '{"headline":"Existing story before 006","what_happened":"It happened."}', true, now());
      INSERT INTO articles (
        source_id, original_url, canonical_url, title, title_norm, language, published_at, story_id
      )
      VALUES
        ('geo', 'https://geo.tv/old-1', 'https://geo.tv/old-1', 'Existing Geo report', 'existing geo report', 'en', now(), 1),
        ('bbc-world', 'https://bbc.co.uk/old-2', 'https://bbc.co.uk/old-2', 'Existing BBC headline', 'existing bbc headline', 'en', now(), NULL);
      INSERT INTO editions (edition_date, slot, status, sent_at)
      VALUES ('2026-12-31', '15:00', 'sent', now());
      INSERT INTO edition_items (edition_id, story_version_id, position)
      VALUES (1, 1, 1);
    `);

    assert.equal(
      (await existing.query(`SELECT to_regclass('headline_checks') AS t`)).rows[0].t,
      null,
    );

    // Apply migration 006 on top of the populated database.
    await cp(path.join(srcDir, '006_web_cards.sql'), path.join(dir, '006_web_cards.sql'));
    assert.deepEqual(await applyMigrations(existing, dir), ['006_web_cards.sql']);

    // Existing rows stay intact and web_card starts NULL until config sync sets it.
    assert.equal((await existing.query('SELECT count(*)::int AS n FROM stories')).rows[0].n, 1);
    assert.equal((await existing.query('SELECT count(*)::int AS n FROM articles')).rows[0].n, 2);
    assert.equal((await existing.query('SELECT count(*)::int AS n FROM editions')).rows[0].n, 1);
    assert.equal(
      (await existing.query(`SELECT web_card FROM sources WHERE id = 'bbc-world'`)).rows[0]
        .web_card,
      null,
    );

    // Config sync populates web_card on headline_only card sources and keeps existing data.
    await syncConfig(existing, CONFIG);
    assert.equal(
      (await existing.query(`SELECT web_card FROM sources WHERE id = 'bbc-world'`)).rows[0]
        .web_card,
      'BBC',
    );
    assert.equal(
      (await existing.query(`SELECT web_card FROM sources WHERE id = 'npr'`)).rows[0].web_card,
      'NPR',
    );
    assert.equal(
      (await existing.query(`SELECT web_card FROM sources WHERE id = 'geo'`)).rows[0].web_card,
      null,
    );
    assert.equal((await existing.query('SELECT count(*)::int AS n FROM articles')).rows[0].n, 2);

    // headline_checks works with pre-existing articles and rejects web_card on full sources.
    const bbcId = (
      await existing.query(
        `SELECT id FROM articles WHERE canonical_url = 'https://bbc.co.uk/old-2'`,
      )
    ).rows[0].id;
    await existing.query(
      `INSERT INTO headline_checks (article_id, story_id, shown) VALUES ($1, NULL, true)`,
      [bbcId],
    );
    assert.equal(
      (await existing.query(`SELECT shown FROM headline_checks WHERE article_id = $1`, [bbcId]))
        .rows[0].shown,
      true,
    );
    await assert.rejects(existing.query(`UPDATE sources SET web_card = 'Geo' WHERE id = 'geo'`));
  } finally {
    await existing.close();
    await rm(dir, { recursive: true, force: true });
  }
});
