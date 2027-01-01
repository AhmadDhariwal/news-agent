// The website as it will run at Cloudflare, with `wrangler dev` on this computer: npm run test:cloud
import test from 'node:test';
import assert from 'node:assert/strict';
import { startCloud } from './cloud.js';

const HEADER = 'Cf-Access-Jwt-Assertion';
const PAGES = [
  'home',
  'home?edition=1',
  'stories',
  'stories?category=world&region=europe&sort=important',
  'stories?search=train',
  'stories?ids=51,52',
  'stories/51',
  'headlines',
  'editions',
  'editions/6',
  'sources',
];

test('only a right token opens the news', async (t) => {
  const cloud = await startCloud();
  t.after(cloud.close);
  const get = (path, token) =>
    fetch(`${cloud.origin}/api/${path}`, { headers: token ? { [HEADER]: token } : {} });
  const past = Math.floor(Date.now() / 1000) - 60;
  const right = await cloud.token();

  const wrong = {
    'no token': undefined,
    'no real token': 'abc',
    'another key': await cloud.token({}, { forged: true }),
    'an unknown key': await cloud.token({}, { head: { alg: 'RS256', kid: 'other' } }),
    'no signature': (await cloud.token({}, { head: { alg: 'none', kid: 'test-key' } })).replace(
      /[^.]*$/,
      '',
    ),
    'another website': await cloud.token({ aud: ['other'] }),
    'another login page': await cloud.token({ iss: 'https://other.cloudflareaccess.com' }),
    'an old token': await cloud.token({ exp: past }),
    'no end': await cloud.token({ exp: undefined }),
    'a token for later': await cloud.token({ nbf: past + 3600 }),
    'a changed token': right.replace(
      /^([^.]*)\.[^.]*/,
      `$1.${btoa('{"aud":["daily-brief-test"]}')}`,
    ),
  };
  for (const [name, token] of Object.entries(wrong)) {
    const response = await get('home', token);
    assert.equal(response.status, 403, name);
    assert.equal(response.headers.get('cache-control'), 'no-store', name);
    assert.deepEqual(await response.json(), { error: 'Please log in' });
  }
  // A request cannot switch the check off.
  for (const headers of [{ TEAM_DOMAIN: '' }, { 'X-Skip-Access': '1' }, { Cookie: 'admin=1' }])
    assert.equal((await fetch(cloud.origin + '/api/home?access=off', { headers })).status, 403);

  for (const path of PAGES) {
    const response = await get(path, right);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('cache-control'), 'private, max-age=60', path);
    assert.equal(response.headers.get('x-powered-by'), null);
    // Packed by the program (server/http/gzip.js). fetch unpacks it again.
    assert.equal(response.headers.get('content-encoding'), 'gzip', path);
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8', path);
    assert.ok(Object.keys(await response.json()).length);
  }
  // A client without gzip gets the same answer unpacked.
  const plain = await fetch(cloud.origin + '/api/home', {
    headers: { [HEADER]: right, 'Accept-Encoding': 'identity' },
  });
  assert.equal(plain.headers.get('content-encoding'), null);
  assert.deepEqual(await plain.json(), await (await get('home', right)).json());
  // Many readers' requests at the same time do not mix.
  const ids = [51, 52, 53, 54, 55, 57, 58, 59];
  const stories = await Promise.all(
    ids.map(async (id) => (await get('stories/' + id, right)).json()),
  );
  assert.deepEqual(
    stories.map((story) => story.story_id),
    ids,
  );

  assert.equal((await get('stories/900', right)).status, 404);
  assert.equal((await get('stories?page=0', right)).status, 400);
  assert.equal((await get('nothing', right)).status, 404);
  const post = await fetch(cloud.origin + '/api/home', {
    method: 'POST',
    headers: { [HEADER]: right },
  });
  assert.equal(post.status, 405);
  // The program has no code to read a request body (web/wrangler.jsonc). A body is refused and
  // changes nothing.
  for (const [type, body] of [
    ['application/json', '{"a":1}'],
    ['application/x-www-form-urlencoded', 'a[b]=1&a[c]=2'],
    ['text/plain; charset=koi8-r', 'abc'],
  ]) {
    const response = await fetch(cloud.origin + '/api/stories', {
      method: 'POST',
      headers: { [HEADER]: right, 'Content-Type': type },
      body,
    });
    assert.equal(response.status, 405, type);
  }
  // The address is read without qs: a list or an object in it is refused as before.
  for (const query of ['category=world&category=sport', 'category[a]=world', 'page[]=1'])
    assert.equal((await get('stories?' + query, right)).status, 400, query);
  assert.equal((await get('home', right)).status, 200);

  // The website itself is served from files. An unknown page opens index.html.
  for (const path of ['/', '/world', '/story/51', '/health', '/editions/6/preview']) {
    const response = await fetch(cloud.origin + path);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /<daily-brief>/, path);
  }
  const page = await fetch(cloud.origin + '/');
  assert.equal(page.headers.get('x-frame-options'), 'DENY');
  assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
  // No news and no part of a token in the log.
  assert.ok(!cloud.output().includes(right.slice(-40)));
});

test('without the Access settings nobody can read', async (t) => {
  const cloud = await startCloud({ settings: false });
  t.after(cloud.close);
  const token = await cloud.token();
  for (const headers of [{}, { [HEADER]: token }])
    assert.equal((await fetch(cloud.origin + '/api/home', { headers })).status, 403);
});
