import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchHeadlines, removeRepeatedEvents } from '../../src/match.js';

const left = (...titles) => removeRepeatedEvents(titles.map((title) => ({ title }))).map((h) => h.title);

test('headlines about one event from several publishers appear once', () => {
  assert.equal(left('Palestinian death toll from Gaza war passes 75,000', 'Gaza war death toll reaches 75,000').length, 1);
  assert.equal(left('Seven Naga men shot dead in Manipur', "Seven killed by gunmen in India's Manipur").length, 1);
  assert.deepEqual(removeRepeatedEvents([{ title: 'Gaza war death toll reaches 75,000' }], ['Palestinian death toll in Gaza passes 75,000']), [], 'also when the reader saw it before');
});

test('different events stay separate', () => {
  for (const pair of [
    ['Three killed in Karachi road accident', 'Three killed in Karachi factory fire'], ['Gold price rises by Rs 2,000', 'Gold price falls by Rs 2,000'], ['Gold rises by Rs 2,000 per tola', 'Silver rises by Rs 2,000 per tola'],
    ['Five killed in Lahore shooting', 'Seven killed in Lahore shooting'], ['Iran and US hold talks in Oman', 'Iran and US exchange fire near Hormuz'], ['Pakistan beat India in Asia Cup', 'Pakistan and India exchange prisoner lists'],
  ]) assert.equal(left(...pair).length, 2, pair.join(' / '));
});

test('a headline is not matched when unsure, when it fits two stories, or when it is much older', () => {
  const now = Date.parse('2026-12-29T10:00:00Z');
  const story = (story_id, headline) => ({ story_id, headline, published_ms: now });
  const headline = (title, hours = 0) => ({ id: 1, title, published_ms: now - hours * 3600000 });
  const count = (stories, item) => [...matchHeadlines(stories, [item]).values()].flat().length;
  const quake = story(1, 'Earthquake kills 1,200 people in northern Chile');
  assert.equal(count([quake], headline('Chile earthquake death toll reaches 1,200')), 1);
  assert.equal(count([quake], headline('Chile earthquake death toll reaches 1,200', 40)), 0);
  assert.equal(count([quake], headline('Chile elects a new president')), 0);
  assert.equal(count([quake, story(2, 'Earthquake kills 1,200 people in northern Chile')], headline('Chile earthquake death toll reaches 1,200')), 0);
});
