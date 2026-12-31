import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncConfig } from '../../scripts/lib/sync-config.js';
import { createMigratedDatabase } from './database.js';

/** Runs the same SQL files as the n8n workflow. */
const sql = (name) =>
  readFileSync(new URL(`../../workflows/templates/sql/${name}.sql`, import.meta.url), 'utf8');
let db;
const run = async (name, params) => (await db.query(sql(name), params)).rows[0];
const problems = async () =>
  (await db.query('SELECT problem FROM alerts ORDER BY problem')).rows.map((row) => row.problem);

before(async () => {
  db = await createMigratedDatabase();
  await syncConfig(db, fileURLToPath(new URL('../../config/', import.meta.url)));
});
beforeEach(() =>
  db.exec(`
    DELETE FROM alerts;
    DELETE FROM editions;
    DELETE FROM run_log;
    DELETE FROM ai_usage;
    DELETE FROM articles;
    UPDATE sources SET consecutive_failures = 0;
  `),
);
after(() => db.close());

test('a healthy system has no alerts', async () => {
  await db.exec(`
    INSERT INTO editions (edition_date, slot, status, sent_at)
    VALUES ((now() AT TIME ZONE 'Asia/Karachi')::date, '10:00', 'sent', now())
  `);
  assert.equal((await run('find-problems')).new_alerts, 0);
});

test('each problem is reported once', async () => {
  await db.exec(`
    UPDATE sources
    SET consecutive_failures = 12, last_error = '403'
    WHERE id = 'geo';
    INSERT INTO editions (edition_date, slot, status)
    VALUES
      ((now() AT TIME ZONE 'Asia/Karachi')::date, '10:00', 'failed'),
      ((now() AT TIME ZONE 'Asia/Karachi')::date, '11:00', 'skipped');
    INSERT INTO ai_usage (usage_date, purpose, model)
    SELECT (now() AT TIME ZONE 'America/Los_Angeles')::date, 'x', 'm'
    FROM generate_series(1, 200);
  `);
  assert.equal((await run('find-problems')).new_alerts, 4);
  assert.equal((await run('find-problems')).new_alerts, 0);
  assert.deepEqual(
    (await problems()).map((p) => p.replace(/\d{4}-\d\d-\d\d/, 'DATE')),
    ['ai-cap', 'edition-DATE-10:00', 'edition-DATE-11:00', 'source-geo'],
  );
});

test('alerts wait until the email was accepted', async () => {
  await db.exec(`UPDATE sources SET consecutive_failures = 12 WHERE id = 'geo'`);
  await run('find-problems');
  const { ids, waiting, text } = await run('load-alerts');
  assert.equal(waiting, 1);
  assert.match(text, /Geo News failed 12 times/);
  await run('mark-alerts', [JSON.stringify(ids), false]);
  assert.equal((await run('load-alerts')).waiting, 1);
  await run('mark-alerts', [JSON.stringify(ids), true]);
  assert.equal((await run('load-alerts')).waiting, 0);
});

test('a run that stopped while sending is closed as failed, never as pending', async () => {
  await db.exec(`
    INSERT INTO editions (edition_date, slot, status, claimed_at)
    VALUES
      ('2026-12-28', '10:00', 'sending', now() - interval '31 minutes'),
      ('2026-12-28', '11:00', 'sending', now());
    INSERT INTO run_log (run_key, mode, started_at)
    VALUES
      ('old', 'scheduled', now() - interval '2 days'),
      ('now', 'scheduled', now());
  `);
  const result = await run('close-stuck');
  assert.deepEqual(result, { editions: 1, runs: 1, first_run_today: true });
  assert.deepEqual(
    (await db.query('SELECT status FROM editions ORDER BY slot')).rows.map((r) => r.status),
    ['failed', 'sending'],
  );
});

test('old articles and logs are deleted, stories and their links stay', async () => {
  await db.exec(`
    INSERT INTO stories (id, category, importance, headline)
    OVERRIDING SYSTEM VALUE
    VALUES (900, 'world', 5, 'H');
    INSERT INTO articles (
      source_id,
      story_id,
      original_url,
      canonical_url,
      title,
      title_norm,
      language,
      published_at,
      fetched_at
    )
    SELECT
      'geo',
      900,
      'https://x.example/' || d,
      'https://x.example/' || d,
      'T',
      't',
      'en',
      now(),
      now() - make_interval(days => d)
    FROM unnest(ARRAY[1, 89, 91]) AS d;
    INSERT INTO run_log (run_key, mode, started_at)
    VALUES
      ('a', 'test', now() - interval '15 days'),
      ('b', 'test', now());
  `);
  await db.query('SELECT save_story_versions($1::jsonb)', [
    JSON.stringify([
      {
        story_id: 900,
        content_en: { headline: 'H' },
        content_ur: null,
        is_ai: true,
        published_at: '2026-12-01T00:00:00Z',
        sources: [{ url: 'https://x.example/91', source_name: 'Geo', title: 'T' }],
      },
    ]),
  ]);
  assert.deepEqual(await run('delete-old'), { articles: 1, log_rows: 1 });
  assert.equal(
    (await db.query('SELECT sources FROM story_details WHERE story_id = 900')).rows[0].sources[0]
      .url,
    'https://x.example/91',
  );
});

test('a new version is an update only after an older one was sent', async () => {
  const version = JSON.stringify([
    {
      story_id: 900,
      content_en: { headline: 'H2' },
      content_ur: null,
      is_ai: true,
      published_at: '2026-12-01T00:00:00Z',
      sources: [],
    },
  ]);
  await db.query('SELECT save_story_versions($1::jsonb)', [version]);
  const latest = async () =>
    (
      await db.query(
        `SELECT version_id, version, is_update
         FROM story_details
         WHERE story_id = 900
         ORDER BY version DESC
         LIMIT 1`,
      )
    ).rows[0];
  const second = await latest();
  assert.deepEqual([second.version, second.is_update], [2, false]);
  await db.exec(`
    INSERT INTO editions (id, edition_date, slot, status)
    OVERRIDING SYSTEM VALUE
    VALUES (77, '2026-12-28', '10:00', 'sending')
  `);
  assert.equal(
    (
      await run('mark-sent', [
        77,
        JSON.stringify([
          {
            version_id: second.version_id,
            read_also: [{ name: 'BBC', url: 'https://bbc.example/1' }],
          },
        ]),
        '[]',
        null,
        '{"size_kb": 1}',
      ])
    ).stories,
    1,
  );
  await db.query('SELECT save_story_versions($1::jsonb)', [version]);
  assert.equal((await latest()).is_update, true);
  await db.exec('DELETE FROM edition_items');
});
