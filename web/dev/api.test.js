import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { demo } from './app.js';
import { assertPortFree } from './launch.js';

test('demo edition and story responses', async (t) => {
  const { app, db } = await demo();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const get = (path) => fetch('http://127.0.0.1:' + server.address().port + '/api/' + path);
  const home = await (await get('home')).json();
  assert.equal(home.editions.length, 6);
  assert.equal(home.stories[0].image_url, '/api/pictures/train');
  assert.match((await get('pictures/train')).headers.get('content-type'), /svg/);
  assert.equal((await get('pictures/missing')).status, 404);
  assert.equal(home.stories.length, 30);
  assert.ok(
    home.stories.some((s) => s.image_url === null),
    'includes stories without pictures',
  );
  assert.ok(
    home.stories.some((s) => s.is_ai === false),
    'includes stories without AI',
  );
  assert.ok(
    home.stories.some((s) => (s.content_ur?.headline.length ?? 0) > 80),
    'includes long Urdu headlines',
  );
  assert.ok(!JSON.stringify(home).includes('"reading"'));
  assert.equal((await (await get('home?edition=1')).json()).edition.id, 1);
  const story = await (await get('stories/51')).json();
  assert.equal(story.content_ur.reading.length, 2);
  assert.equal(story.related.length, 1);
  assert.equal(story.read_also.length, 2);
  const updated = await (await get('stories/52')).json();
  assert.equal(updated.is_update, true);
  assert.ok(updated.what_changed);
  assert.equal(updated.earlier.length, 1);
  for (const path of ['home?edition=-1', 'stories/x']) assert.equal((await get(path)).status, 400);
  for (const path of ['home?edition=900', 'stories/900'])
    assert.equal((await get(path)).status, 404);
});

test('the real demo has 60 uneven stories from one day and no sent edition', async (t) => {
  const { app, db } = await demo('real');
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const get = async (path) =>
    (await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path)).json();
  const { editions, edition, stories } = await get('home');
  assert.deepEqual([editions, edition], [[], null]);
  const count = (list, key) =>
    list.reduce((all, item) => ({ ...all, [item[key]]: (all[item[key]] ?? 0) + 1 }), {});
  assert.deepEqual(count(stories, 'category'), {
    world: 12,
    pakistan: 30,
    business: 7,
    sport: 4,
    technology: 6,
    entertainment: 1,
  });
  assert.ok(stories.every((s) => Date.now() - Date.parse(s.published_at) < 24 * 3600000));
  assert.ok(stories.filter((s) => !s.image_url).length > 15, 'many without a picture');
  assert.ok(stories.filter((s) => !s.content_en).length >= 3, 'some only in Urdu');
  assert.ok(stories.filter((s) => !s.content_ur).length >= 3, 'some only in English');
  assert.deepEqual((await get('editions')).editions, []);
});

test('launcher port check reports busy ports clearly and package.json exposes local and live', async (t) => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.scripts.local, 'node dev/launch.js local');
  assert.equal(pkg.scripts['demo:real'], 'node dev/demo.js real');
  assert.equal(pkg.scripts.live, 'node dev/launch.js live');

  const blocker = net.createServer();
  blocker.listen(0, '127.0.0.1');
  await once(blocker, 'listening');
  t.after(() => blocker.close());
  const { port } = blocker.address();
  await assert.rejects(() => assertPortFree(port), {
    message: new RegExp(`Port ${port} is already in use`),
  });
});
