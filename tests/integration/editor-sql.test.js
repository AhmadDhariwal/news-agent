import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncConfig } from '../../scripts/lib/sync-config.js';
import { buildEdition } from '../../src/editions/build-edition.js';
import { planJoins } from '../../src/editions/joins.js';
import { chooseStoriesToWrite } from '../../src/editions/texts.js';
import { normalizeTitle } from '../../src/text/normalize.js';
import { createMigratedDatabase } from './database.js';

/** The same SQL files that n8n runs, in the order of a real edition. */
const sql = (name) =>
  readFileSync(new URL(`../../workflows/templates/sql/${name}.sql`, import.meta.url), 'utf8');
let db;
const run = async (name, params) => (await db.query(sql(name), params)).rows[0];
const rows = async (text, params) => (await db.query(text, params)).rows;
const add = async (source, title, hours = 1, agency = null) =>
  (
    await db.query(
      `INSERT INTO articles (
         source_id,
         original_url,
         canonical_url,
         title,
         title_norm,
         snippet,
         language,
         published_at,
         agency
       )
       VALUES ($1, $2, $2, $3, $4, 'Short text.', 'en', now() - make_interval(hours => $5), $6)
       RETURNING id::int`,
      [
        source,
        `https://x.example/${encodeURIComponent(title)}`,
        title,
        normalizeTitle(title),
        hours,
        agency,
      ],
    )
  ).rows[0].id;
const content = (headline) => ({
  headline,
  what_happened: 'It happened.',
  reading: ['One.', 'Two.'],
  place: null,
});
const version = (story_id, headline, extra = {}) => ({
  story_id,
  content_en: content(headline),
  content_ur: null,
  is_ai: true,
  published_at: new Date().toISOString(),
  text_source: 'feed_full',
  sources: [
    { url: `https://x.example/s${story_id}`, source_name: 'Geo', title: headline, label: null },
  ],
  ...extra,
});
const sorted = (ids, headline, extra = {}) => ({
  article_ids: ids,
  existing_story_id: null,
  category: 'world',
  importance: 7,
  status: 'new',
  headline,
  country: 'Cuba',
  world_region: 'americas',
  topic: 'economy',
  ...extra,
});

before(async () => {
  db = await createMigratedDatabase();
  await db.exec(`
    INSERT INTO categories
    VALUES ('region', 'Region', 'x', 9);
    INSERT INTO stories (category, importance, headline)
    VALUES ('region', 5, 'Old regional story');
  `);
  await syncConfig(db, fileURLToPath(new URL('../../config/', import.meta.url)));
});
after(() => db.close());

test('the old Region section becomes part of World', async () => {
  assert.deepEqual(
    await rows(`SELECT category FROM stories WHERE headline = 'Old regional story'`),
    [{ category: 'world' }],
  );
  assert.deepEqual(await rows(`SELECT id FROM categories WHERE id = 'region'`), []);
});

test('only checked sources are on, and pages are opened only for sources with full AI permission', async () => {
  const sources = JSON.parse(
    readFileSync(new URL('../../config/sources.json', import.meta.url), 'utf8'),
  );
  assert.deepEqual(
    sources.filter((s) => s.render_check && s.enabled),
    [],
  );
  for (const source of sources)
    if (source.fetch_article) assert.ok(source.ai_mode === 'full' && source.site, source.id);
  // Turned on by the owner after the Render check of 31 December 2026. Pages are read only from
  // the Jang and Express sites, as before.
  assert.deepEqual(
    sources
      .filter((s) => s.fetch_article && s.enabled)
      .map((s) => s.id)
      .sort(),
    [
      'express-urdu',
      'express-urdu-business',
      'express-urdu-sport',
      'express-urdu-world',
      'jang',
      'jang-business',
      'jang-entertainment',
      'jang-sport',
      'jang-world',
      'techjuice',
    ],
  );
  await assert.rejects(
    db.exec(`UPDATE sources SET fetch_article = true, site = 'bbc.co.uk' WHERE id = 'bbc-world'`),
  );
});

test('from sorting to a sent edition: join, write, refuse, read also, update', async () => {
  const [a, b, c, d] = [
    await add('geo', 'Cuba power grid fails'),
    await add('aaj-english', 'Cubans protest after blackout'),
    await add('geo-business', 'Cuba economy hit by blackout'),
    await add('geo', 'Kenya votes for new parliament'),
  ];
  await run('save-sorted', [
    JSON.stringify([
      sorted([a], 'Cuba power grid fails'),
      sorted([b], 'Cubans protest as power grid fails'),
      sorted([c], 'Cuba economy hurt as power grid fails'),
      sorted([d], 'Kenya votes', { country: 'Kenya', world_region: 'africa', importance: 5 }),
    ]),
  ]);
  const { work: toJoin } = await run('load-stories-to-join');
  assert.equal(toJoin.stories.length, 4);
  const id = Object.fromEntries(toJoin.stories.map((s) => [s.headline, s.story_id]));
  const plan = planJoins(
    [
      {
        relation: 'same',
        story_ids: [
          id['Cuba power grid fails'],
          id['Cubans protest as power grid fails'],
          id['Cuba economy hurt as power grid fails'],
        ],
      },
    ],
    toJoin.stories,
  );
  assert.equal((await run('save-joins', [JSON.stringify(plan)])).joined, 2);

  const restricted = await add('bbc-world', 'Kenya elects a new parliament in a peaceful vote');
  const { work } = await run('load-stories-to-write');
  assert.equal(work.waiting.length, 2);
  assert.equal(work.waiting.find((s) => s.country === 'Cuba').articles.length, 3);
  assert.deepEqual(
    work.headlines.map((h) => h.id),
    [restricted],
  );
  assert.ok(
    work.waiting.every((s) => s.articles.every((x) => x.site === 'geo.tv' || x.site === 'aaj.tv')),
  );
  const stories = chooseStoriesToWrite({ ...work, nowMs: Date.now(), slot: '15:00' });
  assert.equal(stories.length, 2);

  const [cuba, kenya] = [plan.joins[0].keep, id['Kenya votes']];
  await run('save-versions', [
    JSON.stringify([
      version(cuba, 'Power cut hits Cuba'),
      version(kenya, 'Kenya elects a new parliament'),
    ]),
    JSON.stringify([{ story_id: kenya, attempt: 1, reason: 'short version is too long' }]),
    '[]',
  ]);
  assert.deepEqual(await rows('SELECT story_id::int, attempt, reason FROM story_refusals'), [
    { story_id: kenya, attempt: 1, reason: 'short version is too long' },
  ]);
  assert.equal((await run('load-stories-to-write')).work.waiting.length, 0);

  const load = async () => (await run('load-edition', ['15:00'])).edition;
  const edition = await load();
  const built = buildEdition({
    stories: edition.stories,
    headlines: edition.headlines,
    nowMs: Date.now(),
    slot: '15:00',
    settings: edition.settings,
  });
  assert.deepEqual(
    built.chosen.map((s) => s.story_id),
    [cuba, kenya],
  );
  assert.deepEqual(
    [built.chosen[0].text_source, built.chosen[0].world_region],
    ['feed_full', 'americas'],
  );

  const edition_id = (await rows(`SELECT claim_edition('2026-12-29', '15:00')::int AS id`))[0].id;
  const numbers = JSON.stringify({ size_kb: 50 });
  const sent = await run('mark-sent', [
    edition_id,
    JSON.stringify(built.chosen.map((s) => ({ version_id: s.version_id, read_also: s.read_also }))),
    '[]',
    null,
    numbers,
  ]);
  assert.deepEqual([sent.stories, sent.numbers], [2, { size_kb: 50 }]);
  assert.equal((await load()).stories.length, 0, 'nothing is shown twice');
  // The first story of the last email is known before the next one is written and built.
  for (const last of [
    (await load()).last_lead,
    (await run('load-stories-to-write')).work.last_lead,
  ])
    assert.deepEqual([last.story_id, last.content_en.headline], [cuba, 'Power cut hits Cuba']);

  // A development of a joined story goes to the main story and becomes an update.
  const e = await add('geo', 'Cuba restores power');
  await run('save-sorted', [
    JSON.stringify([
      sorted([e], 'Cuba restores power', {
        existing_story_id: plan.joins[0].drop[0],
        status: 'development',
      }),
    ]),
  ]);
  const [again] = (await run('load-stories-to-write')).work.waiting;
  assert.deepEqual([again.story_id, again.previous.headline], [cuba, 'Power cut hits Cuba']);
  await run('save-versions', [
    JSON.stringify([version(cuba, 'Power is back in Cuba', { what_changed: 'Power is back.' })]),
    '[]',
    '[]',
  ]);
  assert.deepEqual(
    (await load()).stories.map((s) => [s.story_id, s.was_sent, s.what_changed]),
    [[cuba, true, 'Power is back.']],
  );
});

test('Gemini is not asked after the deadline, over the limit, or when one model does not answer', async () => {
  const reserve = async (
    model,
    minutes = 5,
    cap = 50,
    backup = null,
    since = new Date(Date.now() - 60000),
    limit = 35,
  ) =>
    await run('reserve-request', [
      3,
      'sorting',
      model,
      cap,
      new Date(Date.now() + minutes * 60000).toISOString(),
      backup,
      since.toISOString(),
      limit,
    ]);
  const first = await reserve('main');
  assert.equal(first.index, 3);
  assert.ok(first.usage_id);
  assert.equal((await reserve('main', -1)).usage_id, null, 'after the deadline');
  assert.equal((await reserve('main', 5, 1)).usage_id, null, 'daily limit');
  for (let i = 0; i < 2; i += 1)
    await run('record-answer', [(await reserve('main')).usage_id, false, 'No answer: HTTP 503']);
  assert.equal(
    (await reserve('main', 5, 50, 'backup')).model,
    'backup',
    'after two failures the backup model is asked first',
  );
  assert.ok((await reserve('main')).usage_id, 'without a backup the model gets two more chances');
  for (let i = 0; i < 2; i += 1)
    await run('record-answer', [(await reserve('main')).usage_id, false, 'No answer: HTTP 503']);
  assert.equal((await reserve('main')).usage_id, null);
  const other = await reserve('main', 5, 50, 'backup');
  assert.ok(other.usage_id && other.model === 'backup', 'the backup model is asked at once');
  // The limit of one edition counts failed requests too, and the next edition starts again.
  const used = (await rows('SELECT count(*)::int AS n FROM ai_usage'))[0].n;
  assert.ok(used >= 5);
  assert.equal(
    (await reserve('new', 5, 50, null, undefined, used)).usage_id,
    null,
    'limit of this edition',
  );
  assert.ok(
    (await reserve('new', 5, 50, null, new Date(Date.now() + 1000), used)).usage_id,
    'the next edition has its own limit',
  );
});

test('a story that has only unsent original text is offered to Gemini again', async () => {
  const id = await add('geo', 'Story without AI text');
  await run('save-sorted', [JSON.stringify([sorted([id], 'Story without AI text')])]);
  const [{ story_id }] = await rows(
    `SELECT id::int AS story_id FROM stories WHERE headline = 'Story without AI text'`,
  );
  const isWaiting = async () =>
    (await run('load-stories-to-write')).work.waiting.some((s) => s.story_id === story_id);
  await run('save-versions', [
    JSON.stringify([version(story_id, 'Original', { is_ai: false })]),
    '[]',
    '[]',
  ]);
  assert.ok(await isWaiting());
  await run('save-versions', [JSON.stringify([version(story_id, 'Explained')]), '[]', '[]']);
  assert.ok(!(await isWaiting()));
});

test('old news without a new fact gets importance 3 and is not written again', async () => {
  const id = await add('geo', 'Old satellite story');
  await run('save-sorted', [
    JSON.stringify([sorted([id], 'Old satellite story', { importance: 7 })]),
  ]);
  const [{ story_id }] = await rows(
    `SELECT id::int AS story_id FROM stories WHERE headline = 'Old satellite story'`,
  );
  assert.ok((await run('load-stories-to-write')).work.waiting.some((s) => s.story_id === story_id));
  await run('save-versions', ['[]', '[]', JSON.stringify([story_id])]);
  assert.deepEqual(await rows(`SELECT importance FROM stories WHERE id = ${story_id}`), [
    { importance: 3 },
  ]);
  assert.ok(
    !(await run('load-stories-to-write')).work.waiting.some((s) => s.story_id === story_id),
  );
});

test('a source that is switched off is not used for new stories, also when its articles were saved before', async () => {
  const [mixedOff, mixedOn, onlyOff, finished] = [
    await add('independent-urdu', 'Off source on the bridge'),
    await add('geo', 'Bridge opens in Thatta'),
    await add('independent-urdu', 'Only the off source has this'),
    await add('independent-urdu', 'Finished text of the off source'),
  ];
  const unsorted = await add('independent-urdu', 'Zebra crossing painted in Sukkur');
  const similar = await add('geo', 'Zebra crossing painted in Sukkur today');
  await run('save-sorted', [
    JSON.stringify([
      sorted([mixedOff, mixedOn], 'Bridge opens'),
      sorted([onlyOff], 'Only off'),
      sorted([finished], 'Finished off'),
    ]),
  ]);
  const id = async (headline) =>
    (await rows(`SELECT id::int AS id FROM stories WHERE headline = '${headline}'`))[0].id;
  const [bridge, off, done] = [
    await id('Bridge opens'),
    await id('Only off'),
    await id('Finished off'),
  ];
  await run('save-versions', [JSON.stringify([version(done, 'Finished off')]), '[]', '[]']);
  assert.deepEqual(await rows(`SELECT enabled FROM sources WHERE id = 'independent-urdu'`), [
    { enabled: false },
  ]);

  const load = async () => {
    const { news } = await run('load-news');
    const { work } = await run('load-stories-to-write');
    const { edition } = await run('load-edition', ['15:00']);
    const { work: joining } = await run('load-stories-to-join');
    return {
      news: news.articles.map((a) => a.id),
      waiting: work.waiting,
      ready: work.ready.map((s) => s.story_id),
      edition: edition.stories.map((s) => s.story_id),
      joining: joining.stories.map((s) => s.story_id),
    };
  };
  const now = await load();
  assert.deepEqual(
    [now.news.includes(unsorted), now.news.includes(similar)],
    [false, true],
    'sorting',
  );
  assert.deepEqual(
    now.waiting.find((s) => s.story_id === bridge).articles.map((a) => a.id),
    [mixedOn],
    'writing uses only the other source',
  );
  assert.ok(!now.waiting.some((s) => s.story_id === off) && !now.joining.includes(off));
  assert.ok(!now.ready.includes(done) && !now.edition.includes(done), 'the email');

  // The same articles are used when the source is on, so the test really checks the switch.
  await db.exec(`UPDATE sources SET enabled = true WHERE id = 'independent-urdu'`);
  const on = await load();
  await db.exec(`UPDATE sources SET enabled = false WHERE id = 'independent-urdu'`);
  assert.ok(
    on.news.includes(unsorted) &&
      on.waiting.some((s) => s.story_id === off) &&
      on.ready.includes(done) &&
      on.edition.includes(done) &&
      on.joining.includes(off),
  );
  assert.equal(on.waiting.find((s) => s.story_id === bridge).articles.length, 2);
});

test('the finished text decides the section, a join takes the place of the newest report, and a repeat becomes one story after sending', async () => {
  const [a, b, c, d] = [
    await add('geo', 'Ferry sinks near Sicily'),
    await add('aaj-english', 'Ferry near Sicily: 40 rescued'),
    await add('geo', 'Court in Lima jails mayor'),
    await add('aaj-english', 'Mayor jailed by Lima court'),
  ];
  await run('save-sorted', [
    JSON.stringify([
      sorted([a], 'Ferry sinks near Sicily', {
        category: 'sport',
        country: 'Malta',
        world_region: 'other',
      }),
      sorted([b], 'Ferry near Sicily: 40 rescued', {
        country: 'Italy',
        world_region: 'europe',
        importance: 5,
      }),
      sorted([c], 'Court in Lima jails mayor', {
        category: 'pakistan',
        country: 'Pakistan',
        world_region: 'south-asia',
      }),
      sorted([d], 'Mayor jailed by Lima court', {
        country: 'Peru',
        world_region: 'americas',
        importance: 5,
      }),
    ]),
  ]);
  const ids = Object.fromEntries(
    (
      await rows(
        `SELECT headline, id::int
         FROM stories
         WHERE headline LIKE '%Sicily%' OR headline LIKE '%Lima%'`,
      )
    ).map((row) => [row.headline, row.id]),
  );
  const [ferry, rescued, court, mayor] = [
    'Ferry sinks near Sicily',
    'Ferry near Sicily: 40 rescued',
    'Court in Lima jails mayor',
    'Mayor jailed by Lima court',
  ].map((title) => ids[title]);
  const { work } = await run('load-stories-to-join');
  const own = work.stories
    .filter((s) => [ferry, rescued].includes(s.story_id))
    .map((s) => ({ ...s, published_ms: s.story_id === rescued ? 2e12 : 1e12 }));
  assert.equal(
    (
      await run('save-joins', [
        JSON.stringify(planJoins([{ relation: 'same', story_ids: [ferry, rescued] }], own)),
      ])
    ).joined,
    1,
  );
  const place = async (id) =>
    (
      await rows('SELECT category, country, world_region, status FROM stories WHERE id = $1', [id])
    )[0];
  assert.deepEqual(await place(ferry), {
    category: 'world',
    country: 'Italy',
    world_region: 'europe',
    status: 'active',
  });

  await run('save-versions', [
    JSON.stringify([
      version(court, 'Court in Lima jails mayor', {
        category: 'world',
        country: 'Peru',
        world_region: 'americas',
      }),
      version(mayor, 'Mayor jailed by Lima court', {
        category: 'world',
        country: null,
        world_region: null,
      }),
    ]),
    '[]',
    '[]',
  ]);
  assert.deepEqual(
    [await place(court), (await place(mayor)).country],
    [{ category: 'world', country: 'Peru', world_region: 'americas', status: 'active' }, null],
  );

  const versionOf = async (id) =>
    (await rows('SELECT max(id)::int AS id FROM story_versions WHERE story_id = $1', [id]))[0].id;
  const items = JSON.stringify([
    {
      version_id: await versionOf(court),
      read_also: [],
      story_id: court,
      importance: 7,
      repeats: [
        {
          story_id: mayor,
          sources: [
            {
              name: 'Other',
              title: 'Mayor jailed',
              url: 'https://other.example/mayor',
              label: null,
            },
          ],
        },
      ],
    },
  ]);
  await run('mark-sent', [0, items, '[]', null, '{}']);
  assert.equal((await place(mayor)).status, 'active', 'a test email changes nothing');
  const edition = (await rows(`SELECT claim_edition('2026-12-30', '18:00')::int AS id`))[0].id;
  assert.equal((await run('mark-sent', [edition, items, '[]', null, '{}'])).joined, 1);
  assert.equal((await place(mayor)).status, 'closed');
  assert.equal(
    (
      await rows(
        `SELECT count(*)::int AS n
         FROM story_sources
         WHERE story_version_id = $1
           AND url = 'https://other.example/mayor'`,
        [await versionOf(court)],
      )
    )[0].n,
    1,
  );
});

test('an unsent text from before the section check is written once more', async () => {
  const id = await add('geo', 'Old text about a harbour');
  await run('save-sorted', [JSON.stringify([sorted([id], 'Old text about a harbour')])]);
  const story_id = (
    await rows(`SELECT id::int FROM stories WHERE headline = 'Old text about a harbour'`)
  )[0].id;
  const isWaiting = async () =>
    (await run('load-stories-to-write')).work.waiting.some((s) => s.story_id === story_id);
  const { place, ...old } = content('Old text about a harbour');
  await run('save-versions', [
    JSON.stringify([version(story_id, 'Old', { content_en: old })]),
    '[]',
    '[]',
  ]);
  assert.equal(await isWaiting(), true);
  await run('save-versions', [JSON.stringify([version(story_id, 'New')]), '[]', '[]']);
  assert.equal(await isWaiting(), false, place ?? 'no place is also an answer');
});
