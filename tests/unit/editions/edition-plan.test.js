import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  countBy,
  planEdition,
  smallPublishersOf,
  takeTurns,
} from '../../../src/editions/edition-plan.js';

const NOW = Date.parse('2026-12-29T10:00:00Z');
const settings = JSON.parse(
  readFileSync(new URL('../../../config/settings.json', import.meta.url), 'utf8'),
);
let id = 0;
const make = (category, count, over = {}) =>
  Array.from({ length: count }, (_, i) => ({
    story_id: (id += 1),
    category,
    importance: 6,
    published_ms: NOW - 3600000,
    headline: 'Solid news update',
    country: `Country ${id}`,
    world_region: ['europe', 'africa', 'middle-east', 'americas'][i % 4],
    topic: ['national', 'economy', 'security', 'courts'][i % 4],
    ...over,
  }));
const plan = (stories) => planEdition(stories, { settings, nowMs: NOW, slot: '15:00' });
const sections = ({ chosen }) => countBy(chosen.slice(1).map((story) => story.category));

test('on a full day the email has a lead, two main sections and four smaller ones, up to 30 stories', () => {
  const result = plan(
    ['pakistan', 'world', 'business', 'technology', 'sport', 'entertainment'].flatMap((category) =>
      make(category, 20),
    ),
  );
  assert.equal(result.chosen.length, 30);
  const count = sections(result);
  for (const main of ['pakistan', 'world']) assert.ok(count[main] >= 8 && count[main] <= 10, main);
  for (const small of ['business', 'technology', 'sport', 'entertainment'])
    assert.ok(count[small] >= 2 && count[small] <= 4, small);
  assert.equal(result.left_out.length, 90, 'every other story has a reason');
  assert.ok(result.left_out.every(({ reason }) => reason));
});

test('no region, country or event fills the World section', () => {
  const world = plan(make('world', 20, { world_region: 'middle-east' }));
  assert.ok(world.chosen.length <= settings.max_world_per_region);
  assert.ok(
    plan(make('world', 20, { country: 'Cuba' })).chosen.length <= settings.max_world_per_country,
  );
  assert.equal(plan(make('world', 6, { event_id: 5 })).chosen.length, 2);
});

test('stories from before the region field still fill the World section', () => {
  const { chosen } = plan([
    ...make('pakistan', 1, { importance: 9 }),
    ...make('world', 20, { world_region: null, country: null }),
  ]);
  assert.equal(sections({ chosen }).world, settings.sections.world.max);
});

test('World is grouped by region, and Pakistan is balanced by subject', () => {
  const { chosen } = plan([...make('pakistan', 1, { importance: 9 }), ...make('world', 8)]);
  const regions = chosen.slice(1).map((story) => story.world_region);
  assert.deepEqual(
    regions,
    [...regions].sort((a, b) => regions.indexOf(a) - regions.indexOf(b)),
  );
  const mixed = plan([
    ...make('pakistan', 12, { topic: 'security', importance: 7 }),
    ...make('pakistan', 9),
  ]);
  assert.ok(new Set(mixed.chosen.map((story) => story.topic)).size >= 4);
});

test('a quiet day gives a short email, and an entertainment story is never the lead when there is real news', () => {
  const quiet = plan([
    ...make('entertainment', 1, { importance: 8 }),
    ...make('pakistan', 1),
    ...make('sport', 1, { importance: 3 }),
  ]);
  assert.deepEqual(
    quiet.chosen.map((story) => story.category),
    ['pakistan', 'entertainment'],
  );
  assert.deepEqual(
    quiet.left_out.map(({ reason }) => reason),
    ['not important enough'],
  );
  assert.deepEqual(plan([]).chosen, []);
});

test('the limits for Gemini protect the morning editions', () => {
  assert.equal(settings.ai_daily_cap, 200);
  assert.equal(Math.min(settings.ai_edition_cap, Math.floor(settings.ai_daily_cap / 5)), 35);
  // The day of Gemini starts at 13:00 in Karachi, so 10:00 and 11:00 are the last of its five
  // editions.
  assert.ok(settings.slots.length * settings.ai_edition_cap <= settings.ai_daily_cap);
  assert.ok(settings.ai_seconds_between_requests >= 5);
});

test('the lead is an event with an accepted AI text, never a reaction', () => {
  const text = (headline, kind = 'event') => ({
    content_en: { headline, kind, what_happened: `${headline}, officials said.` },
    headline,
  });
  const reaction = make('world', 1, {
    importance: 9,
    is_ai: true,
    ...text('Mamdani calls US strikes on Cuba an act of war'),
  });
  const refusal = make('world', 1, {
    importance: 9,
    is_ai: true,
    ...text('Britain answers Washington', 'reaction'),
  });
  const original = make('world', 1, { importance: 9, is_ai: false, ...text('US bombs Cuba') });
  const event = make('business', 1, {
    importance: 8,
    is_ai: true,
    ...text('Power price for industry falls by Rs 7'),
  });
  assert.equal(plan([...reaction, ...refusal, ...original, ...event]).chosen[0], event[0]);
  assert.equal(
    plan([...original, ...make('sport', 1, { is_ai: true, ...text('Pakistan win the final') })])
      .chosen[0].category,
    'sport',
    'better than a lead without AI text',
  );
  assert.equal(
    plan(original).chosen[0],
    original[0],
    'without any AI text the email still has a first story',
  );
  assert.equal(
    plan([
      ...make('world', 1, {
        importance: 9,
        is_waiting: true,
        headline: 'UK refuses to support US strikes',
      }),
      ...make('world', 1, {
        importance: 7,
        is_waiting: true,
        headline: 'US strikes military port in Cuba',
      }),
    ]).chosen[0].importance,
    7,
  );
});

test('one website that is not major fills neither the email nor a section', () => {
  const from = (publisher, is_major = false) => ({
    is_ai: true,
    coverage: [{ publisher, source_id: publisher, is_major }],
  });
  const sites = plan(
    ['pakistan', 'technology', 'business', 'world'].flatMap((category) =>
      make(category, 6, from('techjuice')),
    ),
  );
  const count = countBy(sites.chosen.map((story) => story.category));
  assert.equal(sites.chosen.length, 4);
  assert.ok((count.pakistan ?? 0) <= 2 && (count.technology ?? 0) <= 2);
  assert.ok(sites.left_out.some(({ reason }) => reason === 'enough stories from this website'));
  assert.equal(plan(make('technology', 6, from('techjuice'))).chosen.length, 2);
  assert.equal(
    plan(make('business', 6, from('geo-jang', true))).chosen.length,
    5,
    'a major publisher has no such limit',
  );
  const both = [
    { publisher: 'techjuice', source_id: 'techjuice', name: 'TechJuice' },
    { publisher: 'aaj', source_id: 'aaj', name: 'Aaj', is_major: true },
  ];
  assert.deepEqual(smallPublishersOf({ is_ai: true, coverage: both }), []);
  assert.deepEqual(
    smallPublishersOf({ is_ai: false, coverage: both, sources: [{ name: 'TechJuice' }] }),
    ['techjuice'],
    'the original text of one website counts for it',
  );
});

test('sections take turns when stories are written', () => {
  const order = takeTurns(
    ['pakistan', 'pakistan', 'pakistan', 'business', 'sport', 'sport'].map((category, index) => ({
      category,
      index,
    })),
  );
  assert.deepEqual(
    order.map((story) => story.index),
    [0, 3, 4, 1, 5, 2],
  );
});
