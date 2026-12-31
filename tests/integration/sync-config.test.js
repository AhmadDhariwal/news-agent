import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncConfig } from '../../scripts/lib/sync-config.js';
import { chooseHeadlines } from '../../src/editions/build-edition.js';
import { chooseCandidates } from '../../src/editions/candidates.js';
import { normalizeTitle } from '../../src/text/normalize.js';
import { createMigratedDatabase } from './database.js';

const CONFIG = fileURLToPath(new URL('../../config/', import.meta.url));
const readSql = (name) =>
  readFile(new URL(`../../workflows/templates/sql/${name}`, import.meta.url), 'utf8');

test('config sync is repeatable, keeps history and switches removed sources off', async () => {
  const db = await createMigratedDatabase();
  const dir = await mkdtemp(path.join(tmpdir(), 'news-agent-'));
  const one = async (sql) => (await db.query(sql)).rows[0];
  try {
    await cp(CONFIG, dir, { recursive: true });
    await syncConfig(db, dir);
    assert.equal((await one(`SELECT enabled FROM sources WHERE id = 'test'`)).enabled, false);
    assert.ok((await one('SELECT count(*)::int AS n FROM poems')).n >= 50);
    assert.ok(
      (await one(`SELECT count(*)::int AS n FROM poems WHERE poet LIKE '%اقبال%'`)).n >= 20,
    );

    await db.exec(`INSERT INTO run_log (run_key, mode) VALUES ('first-real-run', 'scheduled')`);
    const installed = (await one(`SELECT value FROM settings WHERE key = 'installed_at'`)).value;
    await db.exec(`
      UPDATE sources SET consecutive_failures = 3 WHERE id = 'geo';
      UPDATE poems SET last_used_on = '2026-12-01';
    `);
    const sources = JSON.parse(await readFile(path.join(dir, 'sources.json'), 'utf8'));
    await writeFile(
      path.join(dir, 'sources.json'),
      JSON.stringify(sources.filter((s) => s.id !== 'bbc-world')),
    );
    await syncConfig(db, dir);

    assert.equal((await one(`SELECT enabled FROM sources WHERE id = 'bbc-world'`)).enabled, false);
    assert.equal(
      (await one(`SELECT consecutive_failures AS n FROM sources WHERE id = 'geo'`)).n,
      3,
    );
    assert.equal(
      (await one('SELECT count(*)::int AS n FROM poems WHERE last_used_on IS NULL')).n,
      0,
    );
    assert.equal(
      (await one(`SELECT value FROM settings WHERE key = 'installed_at'`)).value,
      installed,
    );
  } finally {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('load-news.sql and load-edition.sql support safe dedupe hints, publisher grouping, freshness and allowed summaries', async () => {
  const db = await createMigratedDatabase();
  try {
    await syncConfig(db, CONFIG);
    const insert = (source, url, title, snippet = 'Summary.', hoursAgo = 1, lang = 'en') =>
      db.query(
        `INSERT INTO articles (
           source_id,
           original_url,
           canonical_url,
           title,
           title_norm,
           snippet,
           language,
           published_at
         )
         VALUES ($1, $2, $2, $3, $4, $5, $6, now() - make_interval(hours => $7))
         RETURNING id`,
        [source, url, title, normalizeTitle(title), snippet, lang, hoursAgo],
      );
    await insert('geo', 'https://geo.tv/1', 'Gold price rises by Rs 2,000 per tola in Karachi');
    await insert(
      'geo-business',
      'https://geo.tv/2',
      'Gold price rises by Rs 2000 per tola in Karachi',
    );
    await insert(
      'aaj-english',
      'https://aaj.tv/3',
      'Gold price falls by Rs 2,000 per tola in Karachi',
    );
    await insert(
      'brecorder',
      'https://brecorder.com/4',
      'Gold price rises by Rs 2,000 per tola in Karachi',
    );

    const { news } = (await db.query(await readSql('load-news.sql'))).rows[0];
    const { candidates } = chooseCandidates({
      articles: news.articles,
      pairs: news.pairs,
      nowMs: Date.now(),
      settings: news.settings,
    });
    assert.equal(candidates.length, 2);
    const rise = candidates.find((c) => c.title.includes('rises'));
    const fall = candidates.find((c) => c.title.includes('falls'));
    assert.ok(rise && fall);
    // geo + geo-business = 1 publisher ("geo-jang"), plus brecorder = 2 distinct publishers
    assert.equal(rise.source_count, 2);
    assert.deepEqual(rise.similar_article_ids, [fall.id]);
    assert.deepEqual(fall.similar_article_ids, [rise.id]);

    await insert('bbc-world', 'https://bbc.com/1', 'Fresh BBC report', 'BBC RSS summary text.', 2);
    await insert('npr', 'https://npr.org/2', 'Fresh NPR report', 'NPR summary must not show.', 2);
    await insert(
      'bbc-world',
      'https://bbc.com/3',
      'Older overnight BBC report',
      'Overnight summary.',
      12,
    );

    const { edition } = (await db.query(await readSql('load-edition.sql'), ['15:00'])).rows[0];
    const afternoon = chooseHeadlines({
      articles: edition.headlines,
      pairs: edition.pairs,
      shownBeforeMs: edition.shown_before_ms,
      nowMs: Date.now(),
      slot: '15:00',
      settings: edition.settings,
    });
    assert.equal(afternoon.find((h) => h.source === 'BBC World').summary, 'BBC RSS summary text.');
    assert.equal(afternoon.find((h) => h.source === 'NPR').summary, undefined);
    assert.ok(!afternoon.some((h) => h.title === 'Older overnight BBC report'));

    const morning = chooseHeadlines({
      articles: edition.headlines,
      pairs: edition.pairs,
      shownBeforeMs: edition.shown_before_ms,
      nowMs: Date.now(),
      slot: '10:00',
      settings: edition.settings,
    });
    assert.ok(morning.some((h) => h.title === 'Older overnight BBC report'));
  } finally {
    await db.close();
  }
});
