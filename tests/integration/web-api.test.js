import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createDatabase, createMigratedDatabase, MIGRATIONS } from './database.js';
import { createApp } from '../../server/app.js';
import { checkSchema, OLDER_DATABASE_MESSAGE } from '../../server/db/version.js';
import { getEdition, renderEdition } from '../../server/queries/editions.js';
import { scoreStory } from '../../src/editions/rank.js';
import { seed } from '../../web/dev/data.js';
import { seedReal } from '../../web/dev/real.js';

test('reader endpoints validate filters and protect restricted summaries', async (t) => {
  const db = await createMigratedDatabase();
  await seed(db);
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const get = async (path, status = 200) => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path);
    assert.equal(res.status, status, path);
    return res.json();
  };
  for (const path of ['home', 'stories', 'editions', 'editions/6', 'headlines']) {
    assert.ok(!JSON.stringify(await get(path)).includes('"reading"'));
  }
  assert.equal((await get('home')).stories.length, 30);
  assert.equal((await get('stories/51')).content_en.reading.length, 2);
  assert.equal((await get('stories/83')).story_id, 51, 'joined story returns its main story');
  assert.equal((await get('home?edition=1')).edition.id, 1);
  assert.equal((await get('stories?ids=1,2')).total, 2);

  // Country list reflects real stories and narrows with region.
  const worldAll = await get('stories?category=world');
  assert.deepEqual(worldAll.countries, [
    'Belavia',
    'Kharim',
    'Norland',
    'Qamar',
    'Sundara',
    'Taldor',
    'Verona Bay',
  ]);
  const sundara = await get(
    'stories?category=world&country=Sundara&region=south-asia&sort=important',
  );
  assert.equal(sundara.total, 7);
  assert.deepEqual(sundara.countries, ['Sundara']);

  // "Important (last 2 days)" excludes stories older than 48h unless a date is chosen.
  const important = await get('stories?category=world&sort=important');
  assert.ok(
    !important.stories.some((s) => s.story_id === 81),
    '4-day-old high-importance story excluded',
  );
  const fourDaysDate = new Date(Date.now() - 96 * 3600000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Karachi',
  });
  const importantOnDate = await get(`stories?category=world&sort=important&date=${fourDaysDate}`);
  assert.ok(
    importantOnDate.stories.some((s) => s.story_id === 81),
    'chosen date includes older story',
  );

  // Stories without world_region appear under "other".
  const otherWorld = await get('stories?category=world&region=other');
  assert.ok(otherWorld.stories.some((s) => s.story_id === 69 && s.world_region === null));
  assert.ok(otherWorld.stories.some((s) => s.story_id === 82 && s.world_region === null));

  assert.ok((await get('stories?topic=national')).total);
  assert.ok((await get('stories?search=ٹرین')).total);

  // Headlines: enabled sources only, last 48h unless date chosen, deduplicated per source + title.
  const allHeadlines = await get('headlines');
  assert.ok(
    !allHeadlines.headlines.some((h) => h.source === 'Muted Gazette'),
    'disabled source excluded',
  );
  assert.ok(
    !allHeadlines.headlines.some((h) => h.title.includes('Old harbour bridge')),
    'older than 48h excluded',
  );
  assert.equal(
    allHeadlines.headlines.filter((h) => h.title === 'Garden gate reopens after repairs').length,
    1,
    'duplicate title from same source shown once',
  );
  const threeDaysDate = new Date(Date.now() - 72 * 3600000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Karachi',
  });
  const oldHeadlines = await get(`headlines?date=${threeDaysDate}`);
  assert.ok(
    oldHeadlines.headlines.some((h) => h.title.includes('Old harbour bridge')),
    'chosen date shows old headline',
  );

  assert.equal((await get('headlines?region=south-asia')).headlines[0].summary, null);
  assert.ok((await get('headlines?region=europe')).headlines[0].summary);
  for (const path of [
    'home?edition=0',
    'stories/x',
    'stories?topic=none',
    'stories?country=',
    'stories?sort=x',
    'stories?date=2026-02-30',
    'stories?ids=1,a',
    'headlines?region=x',
    'headlines?page=0',
    'editions?date=x',
    'editions/x',
    'stories?sort=newest&sort=newest',
  ])
    await get(path, 400);
  await db.exec(`
    UPDATE stories
    SET status = 'closed', merged_into = 51
    WHERE id = 52;
    UPDATE editions
    SET status = 'pending', sent_at = null;
  `);
  assert.equal((await get('stories/52')).story_id, 51);
  assert.equal((await get('editions')).editions.length, 0);
  await get('editions/1', 404);
  assert.ok((await get('home')).stories.length);
});

test('without a sent edition, importance and freshness decide together', async (t) => {
  const db = await createMigratedDatabase();
  await seedReal(db);
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const get = async (path, status = 200) => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path);
    assert.equal(res.status, status, path);
    return res.json();
  };
  const { edition, stories } = await get('home');
  assert.equal(edition, null);
  assert.equal(stories.length, 60);
  const newest = [...stories].sort(
    (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at),
  )[0];
  assert.notEqual(stories[0].story_id, newest.story_id, 'the newest story is not the lead');

  // The same order as the rule of the email.
  const { rows } = await db.query('SELECT id::int, importance FROM stories');
  const importance = new Map(rows.map((row) => [row.id, row.importance]));
  const scores = stories.map((s) =>
    scoreStory(
      { importance: importance.get(s.story_id), published_at: s.published_at },
      Date.now(),
    ),
  );
  for (let i = 1; i < scores.length; i++)
    assert.ok(scores[i] <= scores[i - 1] + 0.001, `place ${i}`);

  // One busy section cannot push out the others, and an old big story does not stay on top.
  await db.exec(`
    WITH added AS (
      INSERT INTO stories (category, importance, headline)
      SELECT 'pakistan', 10, 'Busy ' || n
      FROM generate_series(1, 70) n
      RETURNING id
    )
    INSERT INTO story_versions (story_id, version, content_en, is_ai, published_at)
    SELECT id, 1, '{"headline":"Busy","what_happened":"Text."}', true, now() - interval '1 hour'
    FROM added;
    WITH old AS (
      INSERT INTO stories (category, importance, headline)
      VALUES ('world', 10, 'Old')
      RETURNING id
    )
    INSERT INTO story_versions (story_id, version, content_en, is_ai, published_at)
    SELECT
      id,
      1,
      '{"headline":"Old and big","what_happened":"Text."}',
      true,
      now() - interval '9 years'
    FROM old;
  `);
  const busy = (await get('home')).stories;
  assert.equal(busy.length, 60);
  const count = (id) => busy.filter((s) => s.category === id).length;
  assert.deepEqual(
    ['world', 'business', 'technology', 'sport', 'entertainment'].map(count),
    [11, 5, 5, 4, 1],
  );
  assert.ok(!busy.some((s) => s.content_en?.headline === 'Old and big'));
});

test('new stories are counted over all pages', async (t) => {
  const db = await createMigratedDatabase();
  await seedReal(db);
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const get = async (path, status = 200) => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path);
    assert.equal(res.status, status, path);
    return res.json();
  };
  const since = new Date(Date.now() - 12.4 * 3600000).toISOString();
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM story_details WHERE category = 'pakistan' AND created_at > $1`,
    [since],
  );
  const all = await get(`stories?category=pakistan&since=${since}`);
  assert.deepEqual([all.total, all.new_total, all.stories.length], [30, rows[0].n, 20]);
  const fresh = await get(`stories?category=pakistan&since=${since}&only=new`);
  assert.deepEqual(
    [fresh.total, fresh.new_total, fresh.stories.length],
    [30, rows[0].n, Math.min(20, rows[0].n)],
  );
  assert.ok(fresh.stories.every((s) => Date.parse(s.created_at) > Date.parse(since)));
  assert.equal((await get('stories?category=pakistan')).new_total, 0);
  assert.equal(
    (await get('stories?category=pakistan&page=3')).total,
    30,
    'right number on an empty page',
  );
  for (const path of [
    'stories?since=yesterday',
    'stories?since=2026-02-30T10:00:00Z',
    'stories?only=new',
    `stories?only=old&since=${since}`,
    `headlines?since=${since}`,
  ])
    await get(path, 400);
});

test('read-only transaction allows all API reads and blocks every write', async (t) => {
  const raw = await createMigratedDatabase();
  await seed(raw);
  // Same read-only transaction wrapper used by scripts/lib/database.js connectReadOnly.
  const readOnlyDb = {
    async query(sql, params) {
      await raw.query('BEGIN READ ONLY');
      try {
        const res = await raw.query(sql, params);
        await raw.query('COMMIT');
        return res;
      } catch (err) {
        await raw.query('ROLLBACK').catch(() => {});
        throw err;
      }
    },
  };
  const server = createApp(readOnlyDb).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await raw.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const path of [
    '/health',
    '/api/home',
    '/api/stories',
    '/api/stories/51',
    '/api/editions',
    '/api/editions/6',
    '/api/headlines',
    '/api/sources',
  ]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200, path);
  }
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const res = await fetch(base + '/api/stories/51', { method });
    assert.equal(res.status, 405, method);
  }
  const before = (await raw.query('SELECT count(*)::int AS n FROM stories')).rows[0].n;
  await assert.rejects(
    () =>
      readOnlyDb.query(
        "INSERT INTO stories(category, importance, headline) VALUES ('world', 5, 'x')",
      ),
    (err) => err.code === '25006',
  );
  await assert.rejects(
    () => readOnlyDb.query("UPDATE stories SET headline = 'changed' WHERE id = 51"),
    (err) => err.code === '25006',
  );
  await assert.rejects(
    () => readOnlyDb.query('DELETE FROM stories WHERE id = 51'),
    (err) => err.code === '25006',
  );
  await assert.rejects(
    () => readOnlyDb.query("SELECT claim_edition('2026-12-30', '10:00')"),
    (err) => err.code === '25006',
  );
  assert.equal((await raw.query('SELECT count(*)::int AS n FROM stories')).rows[0].n, before);
});

test('the database user of the website reads all pages, and nothing else', async (t) => {
  const db = await createMigratedDatabase();
  await seed(db);
  const sql = await readFile(new URL('../../server/db/web-reader.sql', import.meta.url), 'utf8');
  await db.exec(sql);
  await db.exec(sql); // Running it again changes nothing.
  // Without the read-only transaction on purpose: the rights alone must be enough.
  await db.exec('SET ROLE web_reader');
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  for (const path of [
    '/health',
    '/api/home',
    '/api/home?edition=1',
    '/api/stories',
    '/api/stories?category=world&region=europe&sort=important',
    '/api/stories?search=train&since=2026-01-01T00:00:00Z&only=new',
    '/api/stories/51',
    '/api/stories/83',
    '/api/editions',
    '/api/editions/6',
    '/api/headlines',
    '/api/sources',
    '/editions/6/preview',
  ]) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + path);
    assert.equal(res.status, 200, path);
  }

  const refused = (query) =>
    assert.rejects(
      () => db.query(query),
      (error) => error.code === '42501',
      query,
    );
  const { rows: tables } = await db.query(
    `SELECT c.relname AS name
     FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'v')`,
  );
  const readable = [
    'articles',
    'categories',
    'edition_items',
    'editions',
    'headline_checks',
    'poems',
    'sources',
    'stories',
    'story_details',
    'story_versions',
  ];
  // A new table is closed until somebody opens it in web-reader.sql.
  for (const { name } of tables) {
    if (!readable.includes(name)) await refused(`SELECT * FROM ${name}`);
    if (name !== 'story_details') {
      await refused(`DELETE FROM ${name}`);
      await refused(`TRUNCATE ${name} CASCADE`);
    }
  }
  for (const name of ['settings', 'run_log', 'alerts'])
    assert.ok(
      tables.some((table) => table.name === name),
      name,
    );
  await refused('SELECT last_error FROM sources');
  await refused('SELECT error FROM editions');
  await refused('SELECT title_norm FROM articles');
  await refused("INSERT INTO stories (category, importance, headline) VALUES ('world', 5, 'x')");
  await refused("UPDATE stories SET headline = 'changed'");
  await refused("SELECT claim_edition('2026-12-30', '10:00')");
  await refused("SELECT reserve_ai_request('test', 'test', 5)");
  await refused('CREATE TABLE mine (id int)');
  await refused('CREATE ROLE another');
  const {
    rows: [role],
  } = await db.query(
    `SELECT
       rolsuper,
       rolcreatedb,
       rolcreaterole,
       rolcanlogin,
       rolconfig,
       rolpassword IS NOT NULL AS has_password,
       (SELECT count(*)::int FROM pg_auth_members WHERE member = r.oid) AS groups
     FROM pg_roles r
     WHERE rolname = 'web_reader'`,
  );
  assert.deepEqual(
    [role.rolsuper, role.rolcreatedb, role.rolcreaterole, role.rolcanlogin, role.groups],
    [false, false, false, true, 0],
  );
  assert.ok(role.rolconfig.includes('default_transaction_read_only=on'));
});

test('the browser keeps an answer for one minute, but never an error', async (t) => {
  const db = await createMigratedDatabase();
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const kept = async (path) =>
    (await fetch('http://127.0.0.1:' + server.address().port + path)).headers.get('cache-control');
  for (const path of ['/api/home', '/api/stories', '/api/editions', '/api/headlines'])
    assert.equal(await kept(path), 'private, max-age=60');
  for (const path of ['/health', '/api/stories/1', '/api/stories?page=0', '/api/nothing'])
    assert.equal(await kept(path), 'no-store');
});

test('startup schema check stops with a clear message when migration 004 or 006 is missing', async (t) => {
  const db = await createDatabase();
  t.after(() => db.close());
  const apply = async (file) => db.exec(await readFile(new URL(file, MIGRATIONS), 'utf8'));
  for (const file of ['001_init.sql', '002_pipeline.sql', '003_improvements.sql'])
    await apply(file);
  await assert.rejects(() => checkSchema(db), { message: OLDER_DATABASE_MESSAGE });

  await apply('004_next_phase.sql');
  await apply('005_better_news.sql');
  await assert.rejects(() => checkSchema(db), { message: OLDER_DATABASE_MESSAGE }, 'cards');
  await apply('006_web_cards.sql');
  await checkSchema(db);
});

test('website shows the same stories, lead, order, sources and Read also links as the email edition', async (t) => {
  const db = await createMigratedDatabase();
  await seed(db);
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const dbItems = (
    await db.query(
      `SELECT d.story_id::int, d.sources, i.read_also, i.position
       FROM edition_items i
       JOIN story_details d ON d.version_id = i.story_version_id
       WHERE i.edition_id = 6
       ORDER BY i.position`,
    )
  ).rows;

  const home = await (await fetch(base + '/api/home')).json();
  const editionApi = await (await fetch(base + '/api/editions/6')).json();
  const leadDetail = await (await fetch(base + '/api/stories/' + dbItems[0].story_id)).json();
  const email = await renderEdition(db, await getEdition(db, 6));

  // Same story IDs and exact order across DB, /api/home, and /api/editions/:id
  const expectedIds = dbItems.map((r) => r.story_id);
  assert.deepEqual(
    home.stories.map((s) => s.story_id),
    expectedIds,
  );
  assert.deepEqual(
    editionApi.stories.map((s) => s.story_id),
    expectedIds,
  );
  // Same lead story
  assert.equal(home.stories[0].story_id, dbItems[0].story_id);
  assert.equal(editionApi.stories[0].story_id, dbItems[0].story_id);
  assert.ok(email.html.includes(home.stories[0].content_en.headline));
  // Same sources on every story
  for (let i = 0; i < dbItems.length; i++) {
    assert.deepEqual(home.stories[i].sources, dbItems[i].sources);
    assert.deepEqual(editionApi.stories[i].sources, dbItems[i].sources);
    assert.deepEqual(editionApi.stories[i].read_also, dbItems[i].read_also);
  }
  // Same Read also links on story page and in email HTML
  assert.deepEqual(leadDetail.read_also, dbItems[0].read_also);
  for (const link of dbItems[0].read_also) {
    assert.ok(email.html.includes(link.url), `email includes Read also link ${link.url}`);
    assert.ok(email.html.includes(link.name), `email includes Read also publisher ${link.name}`);
  }
});

// PostgreSQL writes the answers as JSON text (server/queries/columns.js). Times must look as
// JavaScript writes them, numbers must be numbers, and a page after the last one stays empty.
test('answers written by PostgreSQL keep the JavaScript form of times and numbers', async (t) => {
  const db = await createMigratedDatabase();
  await seed(db);
  // Times with microseconds, as now() saves them: JavaScript keeps only milliseconds.
  await db.exec(`UPDATE story_versions SET created_at = created_at + interval '0.123456 seconds'`);
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const get = async (path) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
    return response.json();
  };
  const times = [];
  const numbers = [];
  const look = (value, key) => {
    if (Array.isArray(value)) return value.forEach((item) => look(item, key));
    if (value && typeof value === 'object')
      return Object.entries(value).forEach(([name, item]) => look(item, name));
    if (/_at$/.test(key) && value !== null) times.push(value);
    // The id of a source is its name, such as "geo-world". Other ids are numbers.
    const isNumber = /^(story_id|event_id|importance|version|total|new_total|page|page_size)$/;
    if (isNumber.test(key) || (key === 'id' && typeof value !== 'string')) numbers.push(value);
  };
  for (const path of [
    'home',
    'home?edition=1',
    'stories',
    'stories/51',
    'headlines',
    'editions',
    'editions/6',
    'sources',
  ])
    look(await get(path));
  assert.ok(times.length > 100);
  for (const time of times) assert.equal(time, new Date(time).toISOString());
  assert.ok(
    times.some((time) => time.endsWith('.123Z')),
    'microseconds are cut, not rounded',
  );
  assert.ok(numbers.length > 100);
  assert.ok(numbers.every((value) => value === null || Number.isInteger(value)));
  assert.ok((await get('editions')).editions.every(({ id }) => Number.isInteger(id)));
  assert.ok((await get('headlines')).headlines.every(({ id }) => Number.isInteger(id)));

  const late = await get('stories?page=999');
  assert.deepEqual([late.page, late.stories, late.countries], [999, [], []]);
  assert.deepEqual((await get('editions?page=999')).editions, []);
  assert.deepEqual((await get('headlines?page=999')).headlines, []);
});

test('Today and the first World page show cards of checked headlines, with summaries only where allowed', async (t) => {
  const db = await createMigratedDatabase();
  await seed(db);
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const get = async (path) =>
    (await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path)).json();
  const { cards } = await get('home');
  // Newest first, only sources with a card, only shown ones, only from the last day.
  assert.deepEqual(
    cards.map(({ title, source, mark, summary }) => [title, source, mark, summary]),
    [
      [
        'Garden gate reopens after repairs',
        'Bay Dispatch',
        'Bay',
        'The gates open at noon on Saturday.',
      ],
      ['دریا کے کنارے نیا راستہ کھل گیا', 'Hill Post', 'Hill', null],
      [
        'Harbour library opens a new reading room',
        'Bay Dispatch',
        'Bay',
        'The reading room overlooks the pier.',
      ],
      ['ہفتہ وار بازار کی نئی جگہ کا اعلان', 'Hill Post', 'Hill', null],
    ],
  );
  assert.ok(
    cards.every((card) => card.url.startsWith('https://') && card.published_at.endsWith('Z')),
  );
  assert.deepEqual(
    (await get('home?edition=1')).cards,
    [],
    'an older edition shows what was in it',
  );
  assert.equal((await get('stories?category=world')).cards.length, 4);
  for (const path of [
    'stories?category=world&page=2',
    'stories?category=world&region=europe',
    'stories?category=world&search=harbour',
    'stories?category=pakistan',
    'stories',
  ])
    assert.deepEqual((await get(path)).cards, [], path);
  // A headline about one of our stories is not shown, and neither is an unchecked one.
  await db.exec(`UPDATE headline_checks SET shown = false
    WHERE article_id = (SELECT id FROM articles WHERE canonical_url = 'https://example.org/library')`);
  await db.exec(`DELETE FROM headline_checks
    WHERE article_id = (SELECT id FROM articles WHERE canonical_url = 'https://example.org/market')`);
  assert.deepEqual(
    (await get('home')).cards.map(({ title }) => title),
    ['Garden gate reopens after repairs', 'دریا کے کنارے نیا راستہ کھل گیا'],
  );
});

test('at most 3 cards of one publisher are shown, the newest first, and no others fill the place', async (t) => {
  const db = await createMigratedDatabase();
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  await db.exec(`
    INSERT INTO sources (
      id, name, feed_url, language, region, category_hint, ai_mode, enabled, web_card
    )
    VALUES
      ('ndtv', 'NDTV', 'https://n.example/1', 'en', 'india', 'world', 'headline_only', true, 'NDTV'),
      ('ndtv-world', 'NDTV World', 'https://n.example/2', 'en', 'india', 'world', 'headline_only', true, 'NDTV'),
      ('bbc', 'BBC', 'https://b.example/1', 'en', 'europe', 'world', 'headline_only', true, 'BBC');
  `);
  // The ten cards of NDTV come from two feeds and are newer than those of the BBC.
  const add = (source, n, minutes) =>
    db.query(
      `WITH a AS (
         INSERT INTO articles (source_id, original_url, canonical_url, title, title_norm, language, published_at)
         VALUES ($1, $2, $2, $3, lower($3), 'en', now() - make_interval(mins => $4))
         RETURNING id
       )
       INSERT INTO headline_checks (article_id, shown) SELECT id, true FROM a`,
      [source, `https://x.example/${source}-${n}`, `${source} ${n}`, minutes],
    );
  for (let n = 1; n <= 10; n += 1) await add(n % 2 ? 'ndtv' : 'ndtv-world', n, n);
  const titles = async () => {
    const answer = await fetch('http://127.0.0.1:' + server.address().port + '/api/home');
    return (await answer.json()).cards.map(({ title }) => title);
  };
  const ndtv = ['ndtv 1', 'ndtv-world 2', 'ndtv 3'];
  assert.deepEqual(await titles(), ndtv);
  for (const n of [1, 2]) await add('bbc', n, 60 + n);
  assert.deepEqual(await titles(), [...ndtv, 'bbc 1', 'bbc 2']);
});

test('the run saves card checks again, and articles that are gone take their checks with them', async (t) => {
  const db = await createMigratedDatabase();
  await seed(db);
  t.after(() => db.close());
  const sql = await readFile(
    new URL('../../workflows/templates/sql/save-cards.sql', import.meta.url),
    'utf8',
  );
  const { rows: articles } = await db.query(
    `SELECT id::int FROM articles WHERE source_id = 'bay' ORDER BY id`,
  );
  const checks = articles.map(({ id }, index) => ({
    article_id: id,
    story_id: null,
    shown: index === 0,
  }));
  const {
    rows: [saved],
  } = await db.query(sql, [
    JSON.stringify([...checks, { article_id: 999999, story_id: null, shown: true }]),
  ]);
  assert.deepEqual(saved, { checked: articles.length, shown: 1 });
  const { rows } = await db.query(
    `SELECT count(*)::int AS shown FROM headline_checks h JOIN articles a ON a.id = h.article_id
     WHERE a.source_id = 'bay' AND h.shown`,
  );
  assert.equal(rows[0].shown, 1);
  await db.exec(`DELETE FROM articles WHERE source_id = 'bay'`);
  const { rows: left } = await db.query(
    `SELECT count(*)::int AS n FROM headline_checks h
     WHERE NOT EXISTS (SELECT 1 FROM articles a WHERE a.id = h.article_id)`,
  );
  assert.equal(left[0].n, 0);
  // The website user may read the checks, and a source with AI may never get a card.
  await assert.rejects(db.exec(`UPDATE sources SET web_card = 'X' WHERE ai_mode = 'full'`));
});
