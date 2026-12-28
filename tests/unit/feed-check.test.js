import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { isAllowed, parseRobots } from '../../scripts/lib/feed-check.js';

const robots = parseRobots(`User-agent: *
Disallow: /private
Disallow: /*.xml$
Allow: /feeds/news.xml

User-agent: GPTBot
User-agent: Google-Extended
Disallow: /   # no AI training`);

test('robots rules: longest match wins and groups are kept apart', () => {
  assert.equal(isAllowed(robots, 'news-agent', '/feeds/home'), true);
  assert.equal(isAllowed(robots, 'news-agent', '/private/a'), false);
  assert.equal(isAllowed(robots, 'news-agent', '/other.xml'), false);
  assert.equal(isAllowed(robots, 'news-agent', '/other.xml?x=1'), true);
  assert.equal(isAllowed(robots, 'news-agent', '/feeds/news.xml'), true);
  assert.equal(isAllowed(robots, 'google-extended', '/feeds/home'), false);
});

test('an empty robots file or an empty rule allows everything', () => {
  assert.equal(isAllowed(parseRobots(''), 'news-agent', '/a'), true);
  assert.equal(isAllowed(parseRobots('User-agent: *\nDisallow:'), 'news-agent', '/a'), true);
});

test('the source list is consistent', async () => {
  const read = async (name) => JSON.parse(await readFile(new URL(`../../config/${name}.json`, import.meta.url), 'utf8'));
  const sources = await read('sources');
  const categories = new Set((await read('categories')).map((c) => c.id));
  assert.equal(new Set(sources.map((s) => s.id)).size, sources.length);
  assert.equal(new Set(sources.map((s) => s.feed_url)).size, sources.length);
  for (const source of sources) {
    assert.ok(categories.has(source.category_hint), source.id);
    assert.ok(['full', 'headline_only', 'disabled'].includes(source.ai_mode), source.id);
    assert.ok(!(source.enabled && source.ai_mode === 'disabled'), source.id);
  }
  for (const id of ['bbc-world', 'bbc-urdu', 'the-hindu', 'dawn', 'npr']) {
    assert.equal(sources.find((s) => s.id === id).ai_mode, 'headline_only', id);
  }
});
