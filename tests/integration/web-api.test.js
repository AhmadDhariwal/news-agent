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
  assert.equal((await get('home')).stories.length, 30);
  assert.equal((await get('stories/51')).content_en.reading.length, 2);
  assert.equal((await get('stories/83')).story_id, 51, 'joined story returns its main story');
  assert.equal((await get('home?edition=1')).edition.id, 1);
  assert.equal((await get('stories?ids=1,2')).total, 2);

  // Country list reflects real stories and narrows with region.
  const worldAll = await get('stories?category=world');
  assert.deepEqual(worldAll.countries, ['Belavia', 'Kharim', 'Norland', 'Qamar', 'Sundara', 'Taldor', 'Verona Bay']);
  const sundara = await get('stories?category=world&country=Sundara&region=south-asia&sort=important');
  assert.equal(sundara.total, 7);
  assert.deepEqual(sundara.countries, ['Sundara']);

  // "Important (last 2 days)" excludes stories older than 48h unless a date is chosen.
  const important = await get('stories?category=world&sort=important');
  assert.ok(!important.stories.some((s) => s.story_id === 81), '4-day-old high-importance story excluded');
  const fourDaysDate = new Date(Date.now() - 96 * 3600000).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
  const importantOnDate = await get(`stories?category=world&sort=important&date=${fourDaysDate}`);
  assert.ok(importantOnDate.stories.some((s) => s.story_id === 81), 'chosen date includes older story');

  // Stories without world_region appear under "other".
  const otherWorld = await get('stories?category=world&region=other');
  assert.ok(otherWorld.stories.some((s) => s.story_id === 69 && s.world_region === null));
  assert.ok(otherWorld.stories.some((s) => s.story_id === 82 && s.world_region === null));

  assert.ok((await get('stories?topic=national')).total);
  assert.ok((await get('stories?search=ٹرین')).total);

  // Headlines: enabled sources only, last 48h unless date chosen, deduplicated per source + title.
  const allHeadlines = await get('headlines');
  assert.ok(!allHeadlines.headlines.some((h) => h.source === 'Muted Gazette'), 'disabled source excluded');
  assert.ok(!allHeadlines.headlines.some((h) => h.title.includes('Old harbour bridge')), 'older than 48h excluded');
  assert.equal(
    allHeadlines.headlines.filter((h) => h.title === 'Garden gate reopens after repairs').length,
    1,
    'duplicate title from same source shown once',
  );
  const threeDaysDate = new Date(Date.now() - 72 * 3600000).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
  const oldHeadlines = await get(`headlines?date=${threeDaysDate}`);
  assert.ok(oldHeadlines.headlines.some((h) => h.title.includes('Old harbour bridge')), 'chosen date shows old headline');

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
