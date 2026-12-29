import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { demo } from './app.js';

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
  assert.ok(home.stories.some((s) => s.image_url === null), 'includes stories without pictures');
  assert.ok(home.stories.some((s) => s.is_ai === false), 'includes stories without AI');
  assert.ok(home.stories.some((s) => (s.content_ur?.headline.length ?? 0) > 80), 'includes long Urdu headlines');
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
