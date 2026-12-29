import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMigratedDatabase } from './database.js';
import { createApp } from '../../server/app.js';
import { seed } from '../../web/dev/data.js';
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
  assert.equal((await get('stories/51')).content_en.reading.length, 2);
  assert.equal((await get('home?edition=1')).edition.id, 1);
  assert.equal((await get('stories?ids=1,2')).total, 2);
  assert.equal(
    (await get('stories?category=world&country=Sundara&region=south-asia&sort=important')).total,
    6,
  );
  assert.ok((await get('stories?topic=national')).total);
  assert.ok((await get('stories?search=ٹرین')).total);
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
  await db.exec(
    "UPDATE stories SET status='closed',merged_into=51 WHERE id=52; UPDATE editions SET status='pending',sent_at=null",
  );
  assert.equal((await get('stories/52')).story_id, 51);
  assert.equal((await get('editions')).editions.length, 0);
  await get('editions/1', 404);
  assert.ok((await get('home')).stories.length);
});
