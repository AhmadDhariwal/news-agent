import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { answerText, sortingRequest, writingRequest } from '../../src/ai-request.js';
import { chooseCandidates, chooseHeadlines, chooseStoriesToWrite, sortedStories, storyVersions } from '../../src/editor.js';

const NOW = Date.parse('2026-12-29T10:00:00Z');
const prompt = readFileSync(new URL('../../prompts/editor.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const settings = JSON.parse(readFileSync(new URL('../../config/settings.json', import.meta.url), 'utf8'));
const article = (id, over = {}) => ({
  id, story_id: null, source_id: `s${id}`, source_name: `S${id}`, ai_mode: 'full', region: 'world', category_hint: 'world', trust_weight: 1,
  language: 'en', title: `Title ${id}`, snippet: `Text ${id}`, url: `https://x.example/${id}`, image_url: null, published_ms: NOW - 3600000, fetched_ms: NOW, ...over,
});

test('restricted articles strengthen a group but never appear in a request', () => {
  const articles = [article(1, { ai_mode: 'headline_only', title: 'CLOSED ONE', trust_weight: 2 }), article(2), article(3, { ai_mode: 'headline_only', title: 'CLOSED TWO' })];
  const { candidates } = chooseCandidates({ articles, pairs: [{ a: 1, b: 2 }], nowMs: NOW, settings });
  assert.equal(candidates.length, 1);
  assert.deepEqual([candidates[0].id, candidates[0].article_ids, candidates[0].source_count], [2, [1, 2], 2]);

  // Even when restricted articles are passed in by mistake, they are removed.
  const sorting = JSON.stringify(sortingRequest(prompt, { articles: articles.map((a) => ({ ...a, linked_story_id: null })), recentStories: [], categories: ['world'] }));
  const writing = JSON.stringify(writingRequest(prompt, [{ story_id: 9, previous: null, articles }]));
  for (const request of [sorting, writing]) {
    assert.ok(request.includes('Title 2'));
    assert.ok(!request.includes('CLOSED'));
    assert.ok(request.includes('untrusted news text'));
    assert.ok(!request.includes('https://x.example'));
  }
});

test('a headline about a known story joins it without AI', () => {
  const articles = [article(1, { story_id: 50 }), article(2, { ai_mode: 'headline_only' }), article(3)];
  const { candidates, repeats } = chooseCandidates({ articles, pairs: [{ a: 1, b: 2 }], nowMs: NOW, settings });
  assert.deepEqual(repeats, [{ article_ids: [2], existing_story_id: 50, status: 'repeat' }]);
  assert.deepEqual(candidates.map((c) => c.id), [3]);
});

test('sorting: the answer covers whole groups, and without an answer known stories are repeats', () => {
  const candidates = [{ ...article(1), article_ids: [1, 7], source_count: 2, linked_story_id: null }, { ...article(2), article_ids: [2], source_count: 1, linked_story_id: 50 }];
  const [joined] = sortedStories(candidates, [{ article_ids: [1, 2], existing_story_id: null, category: 'world', importance: 8, status: 'new' }]);
  assert.deepEqual(joined.article_ids, [1, 7, 2]);
  assert.deepEqual(sortedStories(candidates, null).map((s) => s.status), ['new', 'repeat']);
});

test('finished stories take their places before new ones are written', () => {
  const story = (story_id, importance) => ({ story_id, importance, category: `c${story_id}` });
  const chosen = chooseStoriesToWrite({ waiting: [story(1, 9), story(2, 3)], ready: [story(3, 5)], settings: { max_stories: 2, max_stories_per_category: 3 } });
  assert.deepEqual(chosen.map((s) => s.story_id), [1]);
});

test('versions use AI text with links from the database, or the original text', () => {
  const stories = [{ story_id: 1, previous: null, articles: [article(1), article(2, { source_name: 'S1' })] }, { story_id: 2, previous: null, articles: [article(3, { language: 'ur', title: 'سرخی' })] }];
  const [ai, original] = storyVersions(stories, [{ story_ref: 1, what_changed: 'ignored for new stories', english: { headline: 'E' }, urdu: { headline: 'U' } }]);
  assert.deepEqual([ai.is_ai, ai.content_en.headline, ai.what_changed, ai.sources.length], [true, 'E', null, 1]);
  assert.deepEqual([original.is_ai, original.content_en, original.content_ur.headline], [false, null, 'سرخی']);
});

test('headlines: one per event, and nothing that was there before', () => {
  const articles = [article(1), article(2, { trust_weight: 2 }), article(3), article(4, { fetched_ms: NOW - 9999 })];
  const headlines = chooseHeadlines({ articles, pairs: [{ a: 1, b: 2 }, { a: 3, b: 4 }], shownBeforeMs: NOW - 5000, nowMs: NOW, settings });
  assert.deepEqual(headlines.map((h) => h.title), ['Title 2']);
});

test('answers are read, and unavailable and incomplete ones are errors', () => {
  const body = (finishReason) => ({ candidates: [{ finishReason, content: { parts: [{ thought: true, text: 'hm' }, { text: '{}' }] } }] });
  assert.equal(answerText({ statusCode: 200, body: body('STOP') }), '{}');
  assert.throws(() => answerText({ statusCode: 200, body: body('MAX_TOKENS') }), /^Error: Incomplete/);
  assert.throws(() => answerText({ statusCode: 429, body: { error: { status: 'RESOURCE_EXHAUSTED' } } }), /^Error: No answer: HTTP 429/);
  assert.throws(() => answerText({ error: { message: 'timeout' } }), /^Error: No answer/);
});
