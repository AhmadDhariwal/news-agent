import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupByPairs, similarity } from '../../src/dedupe.js';
import { balanceStories, rankGroups, scoreGroup } from '../../src/rank.js';

const NOW = Date.parse('2026-12-28T12:00:00Z');
const article = (id, extra = {}) => ({
  id, source_id: `s${id}`, region: 'pakistan', category_hint: 'pakistan', trust_weight: 1, published_ms: NOW, ...extra,
});

test('similar titles score high in English and Urdu, others low', () => {
  assert.ok(similarity('pm sharif arrives in china for talks', 'pm sharif arrives in china for key talks') > 0.7);
  assert.ok(similarity('وزیر اعظم چین پہنچ گئے', 'وزیر اعظم شہباز چین پہنچ گئے') > 0.6);
  assert.ok(similarity('pm sharif arrives in china', 'gold price falls in karachi') < 0.15);
  assert.equal(similarity('', 'anything'), 0);
});

test('linked pairs become one group, even through a chain', () => {
  const groups = groupByPairs([1, 2, 3, 4].map((id) => article(id)), [{ a: 1, b: 2 }, { a: 2, b: 3 }, { a: 4, b: 99 }]);
  assert.deepEqual(groups.map((g) => g.map((a) => a.id)), [[1, 2, 3], [4]]);
});

test('score rises with independent sources, trust and freshness', () => {
  const base = scoreGroup([article(1)], NOW, {});
  assert.ok(scoreGroup([article(1), article(2)], NOW, {}) > base);
  assert.equal(scoreGroup([article(1), article(2, { source_id: 's1' })], NOW, {}), base);
  assert.ok(scoreGroup([article(1, { trust_weight: 1.4 })], NOW, {}) > base);
  assert.ok(scoreGroup([article(1, { published_ms: NOW - 86400000 })], NOW, {}) < base);
});

test('ranking keeps the limit and leaves room for quieter regions', () => {
  const groups = [
    ...Array.from({ length: 50 }, (_, i) => [article(i + 1, { trust_weight: 1.4 })]),
    [article(90, { region: 'europe', trust_weight: 0.5 })],
  ];
  const ranked = rankGroups(groups, { nowMs: NOW, limit: 40, minPerRegion: 3, categoryWeights: {} });
  assert.equal(ranked.length, 40);
  assert.ok(ranked.some(([a]) => a.region === 'europe'));
});

test('an edition is balanced, but free places are still filled', () => {
  const make = (category, importance) => ({ category, importance });
  const stories = [...Array.from({ length: 10 }, () => make('pakistan', 9)), make('sport', 4), make('world', 6)];
  const chosen = balanceStories(stories, { limit: 6, maxPerCategory: 3 });
  assert.equal(chosen.length, 6);
  assert.ok(chosen.some((s) => s.category === 'sport') && chosen.some((s) => s.category === 'world'));
  assert.equal(chosen.filter((s) => s.category === 'pakistan').length, 4);
});
