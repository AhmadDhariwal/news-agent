import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../../server/app.js';
import { createAccessCheck } from '../../server/http/access.js';
import { describeDatabaseError } from '../../server/http/errors.js';
import { createMigratedDatabase } from './database.js';

let db;
let server;
let base;
const errors = [];
const get = async (path, options) => {
  const response = await fetch(base + path, options);
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    text,
    json: response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null,
  };
};
const listen = (app) =>
  new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
const content = (headline) => ({
  headline,
  what_happened: `${headline} happened`,
  why_it_matters: null,
  background: null,
  conflicting_reports: null,
});

before(async () => {
  db = await createMigratedDatabase();
  await db.exec(`
    INSERT INTO categories
    VALUES ('sport', 'Sport', 'کھیل', 2);
    UPDATE sources
    SET last_error = 'internal detail', consecutive_failures = 1;
    INSERT INTO settings (key, value)
    VALUES ('mail', '{"to": "reader@example.com"}');
    INSERT INTO poems (poet, body, language, source_url)
    VALUES ('غالب', 'شعر', 'ur', 'https://ur.wikisource.org/x');
    INSERT INTO stories (id, category, importance, headline)
    OVERRIDING SYSTEM VALUE
    SELECT n, CASE WHEN n = 1 THEN 'sport' ELSE 'world' END, 5, 'H'
    FROM generate_series(1, 25) n;
  `);
  const versions = Array.from({ length: 25 }, (_, i) => ({
    story_id: i + 1,
    what_changed: null,
    content_en: content(i === 0 ? 'Cricket 100% <b>win</b>' : `Story ${i + 1}`),
    content_ur: i === 0 ? content('کرکٹ کی جیت') : null,
    is_ai: true,
    published_at: new Date(Date.UTC(2026, 11, 28, 0, i)).toISOString(),
    sources: [{ url: `https://x.example/${i}`, source_name: 'Test', title: 'T' }],
  }));
  await db.query('SELECT save_story_versions($1::jsonb)', [JSON.stringify(versions)]);
  await db.query('SELECT save_story_versions($1::jsonb)', [
    JSON.stringify([{ ...versions[1], content_en: content('Story 2 changed') }]),
  ]);
  await db.exec(`
    INSERT INTO editions (edition_date, slot, status, sent_at, headlines, poem_id, error)
    VALUES (
      '2026-12-28',
      '21:00',
      'sent',
      now(),
      '[{"source": "BBC", "title": "Closed headline", "url": "https://bbc.example/1", "language": "en"}]',
      1,
      'internal detail'
    );
    INSERT INTO edition_items
    SELECT 1, id, id
    FROM story_versions
    WHERE story_id IN (1, 3);
  `);
  server = await listen(createApp(db, { logError: (error) => errors.push(error.message) }));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.close();
  await db.close();
});

test('GET /health', async () => {
  assert.deepEqual((await get('/health')).json, { status: 'ok', database: 'ok' });
});

test('GET /api/editions lists editions without internal errors', async () => {
  const { status, json, text } = await get('/api/editions');
  assert.equal(status, 200);
  assert.deepEqual(
    [
      json.editions[0].id,
      json.editions[0].date,
      json.editions[0].status,
      json.editions[0].story_count,
    ],
    [1, '2026-12-28', 'sent', 2],
  );
  assert.ok(!text.includes('internal detail'));
  assert.deepEqual((await get('/api/editions?page=2')).json.editions, []);
});

test('GET /api/editions/:id gives stories, headlines and poem', async () => {
  const { json, text } = await get('/api/editions/1');
  assert.deepEqual(
    json.stories.map((story) => story.story_id),
    [1, 3],
  );
  assert.equal(json.stories[0].sources[0].url, 'https://x.example/0');
  assert.equal(json.headlines[0].title, 'Closed headline');
  assert.equal(json.poem.poet, 'غالب');
  assert.ok(!text.includes('internal detail'));
});

test('GET /api/stories: pages, category, search in both languages, newest version only', async () => {
  const first = (await get('/api/stories')).json;
  assert.deepEqual([first.total, first.stories.length, first.stories[0].story_id], [25, 20, 25]);
  assert.equal((await get('/api/stories?page=2')).json.stories.length, 5);
  assert.deepEqual(
    (await get('/api/stories?category=sport')).json.stories.map((s) => s.story_id),
    [1],
  );
  const search = async (text) =>
    (await get(`/api/stories?search=${encodeURIComponent(text)}`)).json.stories.map(
      (s) => s.story_id,
    );
  assert.deepEqual(await search('cricket'), [1]);
  assert.deepEqual(await search('کرکٹ'), [1]);
  assert.deepEqual(await search('story 2 changed'), [2]);
  assert.deepEqual(await search('%'), [1], '% is a normal character');
  assert.deepEqual(await search("'; DROP TABLE stories; --"), []);
  assert.equal((await get('/api/stories')).json.total, 25);
});

test('GET /api/sources does not show error details', async () => {
  const { json, text } = await get('/api/sources');
  assert.deepEqual(
    [json.sources[0].id, json.sources[0].ai_mode, json.sources[0].consecutive_failures],
    ['test', 'full', 1],
  );
  assert.ok(!text.includes('internal detail'));
});

test('GET /editions/:id/preview shows the email, escaped and without scripts', async () => {
  const { status, headers, text } = await get('/editions/1/preview');
  assert.equal(status, 200);
  assert.match(headers.get('content-type'), /^text\/html/);
  assert.match(headers.get('content-security-policy'), /default-src 'none'/);
  for (const part of [
    'Cricket 100% &lt;b&gt;win&lt;/b&gt;',
    'dir="rtl"',
    'Closed headline',
    'شعر',
    '21:00 edition',
  ])
    assert.ok(text.includes(part), part);
});

test('wrong input gives a clear JSON error', async () => {
  const cases = {
    '/api/editions/abc': 400,
    '/api/editions/0': 400,
    '/api/editions/99999999999': 400,
    '/api/editions/999': 404,
    '/editions/999/preview': 404,
    '/editions/1%27/preview': 400,
    '/api/editions?page=0': 400,
    '/api/stories?page=-1': 400,
    '/api/stories?page=1&page=2': 400,
    '/api/stories?category=nope': 400,
    '/api/stories?search=': 400,
    [`/api/stories?search=${'a'.repeat(101)}`]: 400,
    '/api/stories?search[a]=1&search=': 400,
    '/api/stories?search=%00': 400,
    '/api/editions/%E0%A4%A': 400,
    '/%E0%A4%A': 404,
    '/nothing': 404,
  };
  for (const [path, expected] of Object.entries(cases)) {
    const { status, json } = await get(path);
    assert.equal(status, expected, path);
    assert.deepEqual(Object.keys(json), ['error'], path);
  }
});

test('nothing can be changed', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'])
    assert.equal((await get('/api/stories', { method })).status, 405);
});

test('a database error is logged, and the client sees no details', async () => {
  const secret = 'password authentication failed for user "news" at db.internal';
  const broken = await listen(
    createApp(
      {
        query: async () => {
          throw new Error(secret);
        },
      },
      { logError: (error) => errors.push(error.message) },
    ),
  );
  try {
    const address = `http://127.0.0.1:${broken.address().port}`;
    const response = await fetch(`${address}/api/sources`);
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Internal server error' });
    assert.ok(errors.includes(secret));
    const health = await fetch(`${address}/health`);
    assert.equal(health.status, 503);
    assert.ok(!(await health.text()).includes('password'));
  } finally {
    broken.close();
  }
});

test('describeDatabaseError prints the error kind without leaking addresses, passwords or article text', () => {
  const missingColumn = Object.assign(
    new Error(
      'column "secret_article_text" at postgresql://user:supersecret@db.neon.tech/news does not exist',
    ),
    { code: '42703' },
  );
  const authError = Object.assign(
    new Error('password authentication failed for user "news" on host secret.neon.tech'),
    { code: '28P01' },
  );
  const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5433'), {
    code: 'ECONNREFUSED',
  });
  const unknown = new Error('raw article headline and postgresql://user:pw@host/db');

  assert.equal(describeDatabaseError(missingColumn), 'column does not exist');
  assert.equal(describeDatabaseError(authError), 'database authentication failed');
  assert.equal(describeDatabaseError(refused), 'database connection refused');
  assert.equal(describeDatabaseError(unknown), 'database error');
  for (const err of [missingColumn, authError, refused, unknown]) {
    const text = describeDatabaseError(err);
    assert.ok(
      !text.includes('supersecret') &&
        !text.includes('neon.tech') &&
        !text.includes('article') &&
        !text.includes('127.0.0.1'),
    );
  }
});

test('Cloudflare Access: only a right token opens the news, and missing settings keep it closed', async () => {
  const algorithm = {
    name: 'RSASSA-PKCS1-v1_5',
    hash: 'SHA-256',
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
  };
  const pair = await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify']);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const sign = async (claims, kid = 'one') => {
    const text = `${encode({ alg: 'RS256', kid })}.${encode(claims)}`;
    const signature = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      pair.privateKey,
      new TextEncoder().encode(text),
    );
    return new Headers({
      'Cf-Access-Jwt-Assertion': `${text}.${Buffer.from(signature).toString('base64url')}`,
    });
  };
  let time = Date.parse('2026-12-30T10:00:00Z');
  const teamDomain = 'https://example-team.cloudflareaccess.com';
  const claims = { iss: teamDomain, aud: ['news'], exp: time / 1000 + 60, nbf: time / 1000 };
  let kid = 'one';
  let loads = 0;
  const loadKeys = async (url) => {
    assert.equal(url, teamDomain + '/cdn-cgi/access/certs');
    loads++;
    return { keys: [{ ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid }] };
  };
  const options = { teamDomain, audience: 'news', loadKeys, now: () => time };

  const check = createAccessCheck(options);
  assert.equal(await check(await sign(claims)), true);
  assert.equal(await check(await sign({ ...claims, aud: 'news' })), true);
  assert.equal(await check(new Headers()), false);
  for (const wrong of [
    { aud: ['other'] },
    { aud: undefined },
    { iss: 'https://other.cloudflareaccess.com' },
    { exp: time / 1000 - 1 },
    { exp: undefined },
    { nbf: time / 1000 + 600 },
  ])
    assert.equal(await check(await sign({ ...claims, ...wrong })), false, JSON.stringify(wrong));
  assert.equal(loads, 1, 'the keys are loaded once');

  // Cloudflare changes its key: the new one is loaded, but wrong tokens cannot cause many requests.
  kid = 'two';
  time += 30_000;
  for (let i = 0; i < 5; i++) assert.equal(await check(await sign(claims, 'two')), false);
  assert.equal(loads, 1);
  time += 29_000 + 1_000;
  assert.equal(await check(await sign({ ...claims, exp: time / 1000 + 60 }, 'two')), true);
  assert.equal(loads, 2);

  // Not one setting may be missing or strange, and without keys the answer is no.
  const token = await sign({ ...claims, exp: time / 1000 + 60 }, 'two');
  for (const wrong of [
    { teamDomain: undefined },
    { teamDomain: '' },
    { teamDomain: 'https://evil.example' },
    { teamDomain: 'http://example-team.cloudflareaccess.com' },
    { audience: undefined },
    { audience: ' ' },
  ])
    assert.equal(
      await createAccessCheck({ ...options, ...wrong })(token),
      false,
      JSON.stringify(wrong),
    );
  assert.equal(
    await createAccessCheck({
      ...options,
      loadKeys: async () => {
        throw Error('offline');
      },
    })(token),
    false,
  );
});

test('the program at Cloudflare packs answers only for browsers that accept gzip', async () => {
  const { acceptsGzip, packed } = await import('../../server/http/gzip.js');
  for (const header of ['gzip', 'gzip, deflate, br', 'br;q=1, gzip;q=0.5', '*', 'GZIP'])
    assert.equal(acceptsGzip(header), true, header);
  for (const header of [undefined, null, '', 'br', 'identity', 'gzip;q=0', 'gzip;q=0.0', 'xgzip'])
    assert.equal(acceptsGzip(header), false, String(header));

  const body = JSON.stringify({ text: 'کتاب '.repeat(4000) });
  const answer = () =>
    new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': '1' },
    });
  const asking = (encoding) => new Request('http://x/api/home', { headers: encoding });
  const zipped = packed(asking({ 'Accept-Encoding': 'gzip, br' }), answer());
  assert.equal(zipped.status, 200);
  assert.equal(zipped.headers.get('content-encoding'), 'gzip');
  assert.equal(zipped.headers.get('content-length'), null);
  assert.equal(zipped.headers.get('vary'), 'Accept-Encoding');
  assert.equal(zipped.headers.get('content-type'), 'application/json; charset=utf-8');
  const unpacked = zipped.body.pipeThrough(new DecompressionStream('gzip'));
  assert.equal(await new Response(unpacked).text(), body);

  const plain = packed(asking({}), answer());
  assert.equal(plain.headers.get('content-encoding'), null);
  assert.equal(await plain.text(), body);
  const empty = new Response(null, { status: 304 });
  assert.equal(packed(asking({ 'Accept-Encoding': 'gzip' }), empty), empty);
});
