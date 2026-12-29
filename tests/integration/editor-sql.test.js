import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncConfig } from '../../scripts/lib/sync-config.js';
import { buildEdition, chooseStoriesToWrite, planJoins } from '../../src/editor.js';
import { normalizeTitle } from '../../src/normalize.js';
import { createMigratedDatabase } from './database.js';

/** The same SQL files that n8n runs, in the order of a real edition. */
const sql = (name) => readFileSync(new URL(`../../workflows/templates/sql/${name}.sql`, import.meta.url), 'utf8');
let db;
const run = async (name, params) => (await db.query(sql(name), params)).rows[0];
const rows = async (text) => (await db.query(text)).rows;
const add = async (source, title, hours = 1, agency = null) => (await db.query(
  `INSERT INTO articles (source_id, original_url, canonical_url, title, title_norm, snippet, language, published_at, agency)
   VALUES ($1, $2, $2, $3, $4, 'Short text.', 'en', now() - make_interval(hours => $5), $6) RETURNING id::int`,
  [source, `https://x.example/${encodeURIComponent(title)}`, title, normalizeTitle(title), hours, agency])).rows[0].id;
const content = (headline) => ({ headline, what_happened: 'It happened.', reading: ['One.', 'Two.'] });
const version = (story_id, headline, extra = {}) => ({ story_id, content_en: content(headline), content_ur: null, is_ai: true, published_at: new Date().toISOString(), text_source: 'feed_full', sources: [{ url: `https://x.example/s${story_id}`, source_name: 'Geo', title: headline, label: null }], ...extra });
const sorted = (ids, headline, extra = {}) => ({ article_ids: ids, existing_story_id: null, category: 'world', importance: 7, status: 'new', headline, country: 'Cuba', world_region: 'americas', topic: 'economy', ...extra });

before(async () => {
  db = await createMigratedDatabase();
  await db.exec(`INSERT INTO categories VALUES ('region', 'Region', 'x', 9); INSERT INTO stories (category, importance, headline) VALUES ('region', 5, 'Old regional story')`);
  await syncConfig(db, fileURLToPath(new URL('../../config/', import.meta.url)));
});
after(() => db.close());

test('the old Region section becomes part of World', async () => {
  assert.deepEqual(await rows(`SELECT category FROM stories WHERE headline = 'Old regional story'`), [{ category: 'world' }]);
  assert.deepEqual(await rows(`SELECT id FROM categories WHERE id = 'region'`), []);
});

test('no new source is enabled, and pages are opened only for checked sources with full AI permission', async () => {
  const sources = JSON.parse(readFileSync(new URL('../../config/sources.json', import.meta.url), 'utf8'));
  assert.deepEqual(sources.filter((s) => s.render_check && s.enabled), []);
  for (const source of sources) if (source.fetch_article) assert.ok(source.ai_mode === 'full' && source.site, source.id);
  assert.deepEqual(sources.filter((s) => s.fetch_article && s.enabled).map((s) => s.id).sort(), ['express-urdu', 'jang', 'techjuice']);
  await assert.rejects(db.exec(`UPDATE sources SET fetch_article = true, site = 'bbc.co.uk' WHERE id = 'bbc-world'`));
});

test('from sorting to a sent edition: join, write, refuse, read also, update', async () => {
  const [a, b, c, d] = [await add('geo', 'Cuba power grid fails'), await add('aaj-english', 'Cubans protest after blackout'), await add('geo-business', 'Cuba economy hit by blackout'), await add('geo', 'Kenya votes for new parliament')];
  await run('save-sorted', [JSON.stringify([sorted([a], 'Cuba power grid fails'), sorted([b], 'Cubans protest'), sorted([c], 'Cuba economy'), sorted([d], 'Kenya votes', { country: 'Kenya', world_region: 'africa', importance: 5 })])]);
  const { work: toJoin } = await run('load-stories-to-join');
  assert.equal(toJoin.stories.length, 4);
  const id = Object.fromEntries(toJoin.stories.map((s) => [s.headline, s.story_id]));
  const plan = planJoins([{ relation: 'same', story_ids: [id['Cuba power grid fails'], id['Cubans protest'], id['Cuba economy']] }], toJoin.stories);
  assert.equal((await run('save-joins', [JSON.stringify(plan)])).joined, 2);

  const restricted = await add('bbc-world', 'Kenya elects a new parliament in a peaceful vote');
  const { work } = await run('load-stories-to-write');
  assert.equal(work.waiting.length, 2);
  assert.equal(work.waiting.find((s) => s.country === 'Cuba').articles.length, 3);
  assert.deepEqual(work.headlines.map((h) => h.id), [restricted]);
  assert.ok(work.waiting.every((s) => s.articles.every((x) => x.site === 'geo.tv' || x.site === 'aaj.tv')));
  const stories = chooseStoriesToWrite({ ...work, nowMs: Date.now(), slot: '15:00' });
  assert.equal(stories.length, 2);

  const [cuba, kenya] = [plan.joins[0].keep, id['Kenya votes']];
  await run('save-versions', [JSON.stringify([version(cuba, 'Power cut hits Cuba'), version(kenya, 'Kenya elects a new parliament')]), JSON.stringify([{ story_id: kenya, attempt: 1, reason: 'short version is too long' }]), '[]']);
  assert.deepEqual(await rows('SELECT story_id::int, attempt, reason FROM story_refusals'), [{ story_id: kenya, attempt: 1, reason: 'short version is too long' }]);
  assert.equal((await run('load-stories-to-write')).work.waiting.length, 0);

  const load = async () => (await run('load-edition', ['15:00'])).edition;
  const edition = await load();
  const built = buildEdition({ stories: edition.stories, headlines: edition.headlines, nowMs: Date.now(), slot: '15:00', settings: edition.settings });
  assert.deepEqual(built.chosen.map((s) => s.story_id), [cuba, kenya]);
  assert.deepEqual([built.chosen[0].text_source, built.chosen[0].world_region], ['feed_full', 'americas']);

  const edition_id = (await rows(`SELECT claim_edition('2026-12-29', '15:00')::int AS id`))[0].id;
  const numbers = JSON.stringify({ size_kb: 50 });
  const sent = await run('mark-sent', [edition_id, JSON.stringify(built.chosen.map((s) => ({ version_id: s.version_id, read_also: s.read_also }))), '[]', null, numbers]);
  assert.deepEqual([sent.stories, sent.numbers], [2, { size_kb: 50 }]);
  assert.equal((await load()).stories.length, 0, 'nothing is shown twice');

  // A development of a joined story goes to the main story and becomes an update.
  const e = await add('geo', 'Cuba restores power');
  await run('save-sorted', [JSON.stringify([sorted([e], 'Cuba restores power', { existing_story_id: plan.joins[0].drop[0], status: 'development' })])]);
  const [again] = (await run('load-stories-to-write')).work.waiting;
  assert.deepEqual([again.story_id, again.previous.headline], [cuba, 'Power cut hits Cuba']);
  await run('save-versions', [JSON.stringify([version(cuba, 'Power is back in Cuba', { what_changed: 'Power is back.' })]), '[]', '[]']);
  assert.deepEqual((await load()).stories.map((s) => [s.story_id, s.was_sent, s.what_changed]), [[cuba, true, 'Power is back.']]);
});

test('Gemini is not asked after the deadline, over the limit, or when one model does not answer', async () => {
  const reserve = async (model, minutes = 5, cap = 50, backup = null, since = new Date(Date.now() - 60000), limit = 35) => (await run('reserve-request', [3, 'sorting', model, cap, new Date(Date.now() + minutes * 60000).toISOString(), backup, since.toISOString(), limit]));
  const first = await reserve('main');
  assert.equal(first.index, 3);
  assert.ok(first.usage_id);
  assert.equal((await reserve('main', -1)).usage_id, null, 'after the deadline');
  assert.equal((await reserve('main', 5, 1)).usage_id, null, 'daily limit');
  for (let i = 0; i < 2; i += 1) await run('record-answer', [(await reserve('main')).usage_id, false, 'No answer: HTTP 503']);
  assert.equal((await reserve('main', 5, 50, 'backup')).model, 'backup', 'after two failures the backup model is asked first');
  assert.ok((await reserve('main')).usage_id, 'without a backup the model gets two more chances');
  for (let i = 0; i < 2; i += 1) await run('record-answer', [(await reserve('main')).usage_id, false, 'No answer: HTTP 503']);
  assert.equal((await reserve('main')).usage_id, null);
  const other = await reserve('main', 5, 50, 'backup');
  assert.ok(other.usage_id && other.model === 'backup', 'the backup model is asked at once');
  // The limit of one edition counts failed requests too, and the next edition starts again.
  const used = (await rows('SELECT count(*)::int AS n FROM ai_usage'))[0].n;
  assert.ok(used >= 5);
  assert.equal((await reserve('new', 5, 50, null, undefined, used)).usage_id, null, 'limit of this edition');
  assert.ok((await reserve('new', 5, 50, null, new Date(Date.now() + 1000), used)).usage_id, 'the next edition has its own limit');
});

test('a story that has only unsent original text is offered to Gemini again', async () => {
  const id = await add('geo', 'Story without AI text');
  await run('save-sorted', [JSON.stringify([sorted([id], 'Story without AI text')])]);
  const [{ story_id }] = await rows(`SELECT id::int AS story_id FROM stories WHERE headline = 'Story without AI text'`);
  const isWaiting = async () => (await run('load-stories-to-write')).work.waiting.some((s) => s.story_id === story_id);
  await run('save-versions', [JSON.stringify([version(story_id, 'Original', { is_ai: false })]), '[]', '[]']);
  assert.ok(await isWaiting());
  await run('save-versions', [JSON.stringify([version(story_id, 'Explained')]), '[]', '[]']);
  assert.ok(!await isWaiting());
});

test('old news without a new fact gets importance 3 and is not written again', async () => {
  const id = await add('geo', 'Old satellite story');
  await run('save-sorted', [JSON.stringify([sorted([id], 'Old satellite story', { importance: 7 })])]);
  const [{ story_id }] = await rows(`SELECT id::int AS story_id FROM stories WHERE headline = 'Old satellite story'`);
  assert.ok((await run('load-stories-to-write')).work.waiting.some((s) => s.story_id === story_id));
  await run('save-versions', ['[]', '[]', JSON.stringify([story_id])]);
  assert.deepEqual(await rows(`SELECT importance FROM stories WHERE id = ${story_id}`), [{ importance: 3 }]);
  assert.ok(!(await run('load-stories-to-write')).work.waiting.some((s) => s.story_id === story_id));
});
