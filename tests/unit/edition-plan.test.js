import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { countBy, planEdition } from '../../src/edition-plan.js';

const NOW = Date.parse('2026-12-29T10:00:00Z');
const settings = JSON.parse(readFileSync(new URL('../../config/settings.json', import.meta.url), 'utf8'));
let id = 0;
const make = (category, count, over = {}) => Array.from({ length: count }, (_, i) => ({
  story_id: (id += 1), category, importance: 6, published_ms: NOW - 3600000, headline: 'Solid news update', country: `Country ${id}`, world_region: ['europe', 'africa', 'middle-east', 'americas'][i % 4], topic: ['national', 'economy', 'security', 'courts'][i % 4], ...over,
}));
const plan = (stories) => planEdition(stories, { settings, nowMs: NOW, slot: '15:00' });
const sections = ({ chosen }) => countBy(chosen.slice(1).map((story) => story.category));

test('on a full day the email has a lead, two main sections and four smaller ones, up to 30 stories', () => {
  const result = plan(['pakistan', 'world', 'business', 'technology', 'sport', 'entertainment'].flatMap((category) => make(category, 20)));
  assert.equal(result.chosen.length, 30);
  const count = sections(result);
  for (const main of ['pakistan', 'world']) assert.ok(count[main] >= 8 && count[main] <= 10, main);
  for (const small of ['business', 'technology', 'sport', 'entertainment']) assert.ok(count[small] >= 2 && count[small] <= 4, small);
  assert.equal(result.left_out.length, 90, 'every other story has a reason');
  assert.ok(result.left_out.every(({ reason }) => reason));
});

test('no region, country or event fills the World section', () => {
  const world = plan(make('world', 20, { world_region: 'middle-east' }));
  assert.ok(world.chosen.length <= settings.max_world_per_region);
  assert.ok(plan(make('world', 20, { country: 'Cuba' })).chosen.length <= settings.max_world_per_country);
  assert.equal(plan(make('world', 6, { event_id: 5 })).chosen.length, 2);
});

test('stories from before the region field still fill the World section', () => {
  const { chosen } = plan([...make('pakistan', 1, { importance: 9 }), ...make('world', 20, { world_region: null, country: null })]);
  assert.equal(sections({ chosen }).world, settings.sections.world.max);
});

test('World is grouped by region, and Pakistan is balanced by subject', () => {
  const { chosen } = plan([...make('pakistan', 1, { importance: 9 }), ...make('world', 8)]);
  const regions = chosen.slice(1).map((story) => story.world_region);
  assert.deepEqual(regions, [...regions].sort((a, b) => regions.indexOf(a) - regions.indexOf(b)));
  const mixed = plan([...make('pakistan', 12, { topic: 'security', importance: 7 }), ...make('pakistan', 9)]);
  assert.ok(new Set(mixed.chosen.map((story) => story.topic)).size >= 4);
});

test('a quiet day gives a short email, and an entertainment story is never the lead when there is real news', () => {
  const quiet = plan([...make('entertainment', 1, { importance: 8 }), ...make('pakistan', 1), ...make('sport', 1, { importance: 3 })]);
  assert.deepEqual(quiet.chosen.map((story) => story.category), ['pakistan', 'entertainment']);
  assert.deepEqual(quiet.left_out.map(({ reason }) => reason), ['not important enough']);
  assert.deepEqual(plan([]).chosen, []);
});
