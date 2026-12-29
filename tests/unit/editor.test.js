import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { answerText, sortingRequest, writingRequest } from '../../src/ai-request.js';
import { chooseCandidates, chooseHeadlines, chooseStoriesToWrite, sortedStories, storyVersions } from '../../src/editor.js';

const NOW = Date.parse('2026-12-29T10:00:00Z');
const prompt = readFileSync(new URL('../../prompts/editor.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const settings = JSON.parse(readFileSync(new URL('../../config/settings.json', import.meta.url), 'utf8'));
const article = (id, over = {}) => ({
  id, story_id: null, source_id: `s${id}`, source_name: `S${id}`, publisher: `p${id}`, ai_mode: 'full', show_summary: false,
  region: 'world', category_hint: 'world', trust_weight: 1, language: 'en', title: `Title ${id}`, snippet: `Text ${id}`,
  url: `https://x.example/${id}`, image_url: null, published_ms: NOW - 3600000, fetched_ms: NOW, ...over,
});

test('restricted articles strengthen an almost-identical group, never appear in AI requests, and are never hidden as repeats', () => {
  const sameTitle = 'Parliament passes annual finance bill in Islamabad';
  const articles = [
    article(1, { ai_mode: 'headline_only', show_summary: true, title: sameTitle, snippet: 'CLOSED SUMMARY', trust_weight: 2 }),
    article(2, { title: sameTitle, snippet: 'Open summary' }),
    article(3, { ai_mode: 'headline_only', show_summary: true, title: 'CLOSED TWO', snippet: 'CLOSED TWO SUMMARY' }),
  ];
  const { candidates } = chooseCandidates({ articles, pairs: [{ a: 1, b: 2 }], nowMs: NOW, settings });
  assert.equal(candidates.length, 1);
  assert.deepEqual([candidates[0].id, candidates[0].article_ids, candidates[0].full_article_ids, candidates[0].source_count], [2, [1, 2], [2], 2]);

  // If Gemini marks the story as a repeat, the headline_only article is NOT included in article_ids so it is never hidden.
  const [repeat] = sortedStories(candidates, [{ article_ids: [2], existing_story_id: 50, category: 'pakistan', importance: 6, status: 'repeat' }]);
  assert.deepEqual(repeat.article_ids, [2]);

  // Even when restricted articles with show_summary=true are passed in by mistake, they are stripped before Gemini.
  const sorting = JSON.stringify(sortingRequest(prompt, { articles: articles.map((a) => ({ ...a, linked_story_id: null })), recentStories: [], categories: ['world'] }));
  const writing = JSON.stringify(writingRequest(prompt, [{ story_id: 9, previous: null, articles }]));
  for (const request of [sorting, writing]) {
    assert.ok(request.includes('Open summary'));
    assert.ok(!request.includes('CLOSED'));
    assert.ok(request.includes('untrusted news text'));
    assert.ok(!request.includes('https://x.example'));
  }
});

test('opposite-direction titles stay separate with a hint to Gemini, and headline_only articles are never hidden as repeats', () => {
  const articles = [
    article(1, { story_id: 50, title: 'Gold price rises by Rs 2,000 per tola in Karachi' }),
    article(2, { ai_mode: 'headline_only', title: 'Gold price rises by Rs 2,000 per tola in Karachi' }),
    article(3, { title: 'Gold price rises by Rs 2,000 per tola today' }),
    article(4, { title: 'Gold price falls by Rs 2,000 per tola today' }),
  ];
  const pairs = [{ a: 1, b: 2 }, { a: 1, b: 4 }, { a: 3, b: 4 }];
  const { candidates } = chooseCandidates({ articles, pairs, nowMs: NOW, settings });
  // Both full articles (3 and 4) go to Gemini separately with hints; article 2 (headline_only) is never returned as a repeat.
  assert.deepEqual(candidates.map((c) => c.id).sort((a, b) => a - b), [3, 4]);
  const rise = candidates.find((c) => c.id === 3);
  const fall = candidates.find((c) => c.id === 4);
  assert.deepEqual(rise.similar_article_ids, [4]);
  assert.deepEqual(fall.similar_article_ids, [3]);
  assert.equal(fall.linked_story_id, null);
  assert.equal(fall.hint_story_id, 50);

  // Hints appear in the Gemini sorting request, while fallback does not falsely mark fall as a repeat of story 50.
  const req = sortingRequest(prompt, { articles: candidates, recentStories: [{ id: 50, headline: articles[0].title }], categories: ['business'] });
  const payload = JSON.parse(req.contents[0].parts[0].text);
  assert.equal(payload.articles.find((a) => a.id === 4).probably_same_as_story, 50);
  assert.deepEqual(payload.articles.find((a) => a.id === 4).similar_articles, [3]);
  assert.deepEqual(sortedStories(candidates, null).map((s) => s.status), ['new', 'new']);
});

test('same-publisher feeds count as one source in candidate ranking', () => {
  const title = 'Parliament approves new economic package today';
  const articles = [
    article(1, { source_id: 'geo', publisher: 'geo-jang', title }),
    article(2, { source_id: 'geo-business', publisher: 'geo-jang', title }),
    article(3, { source_id: 'jang', publisher: 'geo-jang', title }),
  ];
  const { candidates } = chooseCandidates({ articles, pairs: [{ a: 1, b: 2 }, { a: 2, b: 3 }], nowMs: NOW, settings });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].source_count, 1);
});

test('sorting: the answer covers whole groups, fallback marks auto-linked stories as repeats and downrates trivia', () => {
  const candidates = [
    { ...article(1), article_ids: [1, 7], full_article_ids: [1, 7], source_count: 2, linked_story_id: null },
    { ...article(2), article_ids: [2], full_article_ids: [2], source_count: 1, linked_story_id: 50 },
    { ...article(3, { title: 'Top 10 movies of 2026' }), article_ids: [3], full_article_ids: [3], source_count: 1, linked_story_id: null },
  ];
  const [joined] = sortedStories(candidates.slice(0, 2), [{ article_ids: [1, 2], existing_story_id: null, category: 'world', importance: 8, status: 'new' }]);
  assert.deepEqual(joined.article_ids, [1, 7, 2]);
  const fallback = sortedStories(candidates, null);
  assert.deepEqual(fallback.map((s) => s.status), ['new', 'repeat', 'new']);
  assert.equal(fallback[2].importance, 2);
});

test('finished stories take their places before new ones are written, respecting freshness and minimum importance', () => {
  const story = (story_id, importance, ageHours = 1) => ({
    story_id, importance, category: `c${story_id}`, published_ms: NOW - ageHours * 3600000, headline: `Story ${story_id}`,
  });
  const chosen = chooseStoriesToWrite({
    waiting: [story(1, 9, 1), story(2, 3, 1), story(4, 6, 12)],
    ready: [story(3, 5, 1)],
    nowMs: NOW,
    slot: '15:00',
    settings: { ...settings, max_stories: 2, max_stories_per_category: 3 },
  });
  assert.deepEqual(chosen.map((s) => s.story_id), [1]);
});

test('versions use AI text with links from the database, or the original text', () => {
  const stories = [{ story_id: 1, previous: null, articles: [article(1), article(2, { source_name: 'S1' })] }, { story_id: 2, previous: null, articles: [article(3, { language: 'ur', title: 'سرخی' })] }];
  const [ai, original] = storyVersions(stories, [{ story_ref: 1, what_changed: 'ignored for new stories', english: { headline: 'E' }, urdu: { headline: 'U' } }]);
  assert.deepEqual([ai.is_ai, ai.content_en.headline, ai.what_changed, ai.sources.length], [true, 'E', null, 1]);
  assert.deepEqual([original.is_ai, original.content_en, original.content_ur.headline], [false, null, 'سرخی']);
});

test('headlines: auto-merge only matching events, apply freshness, and show RSS summary only when allowed up to 300 chars', () => {
  const longSummary = `${'BBC summary sentence about the talks. '.repeat(10)}end`;
  const articles = [
    article(1, { title: 'Central bank keeps interest rate unchanged', snippet: 'Short summary', show_summary: false }),
    article(2, { title: 'Central bank keeps interest rate unchanged', trust_weight: 2, snippet: longSummary, show_summary: true }),
    article(3, { title: 'Gold price falls by Rs 1,000 today', snippet: 'Price dropped in local market.', show_summary: true }),
    article(4, { title: 'Gold price rises by Rs 1,000 today', fetched_ms: NOW - 9999 }),
    article(5, { title: 'Overnight summit ends in Geneva', published_ms: NOW - 12 * 3600000, show_summary: true, snippet: 'Delegates signed a pact.' }),
  ];
  const pairs = [{ a: 1, b: 2 }, { a: 3, b: 4 }];

  // At 15:00 (8h limit): article 5 (12h) is excluded; article 3 ("falls") is NOT merged with shown article 4 ("rises").
  const afternoon = chooseHeadlines({ articles, pairs, shownBeforeMs: NOW - 5000, nowMs: NOW, slot: '15:00', settings });
  assert.deepEqual(afternoon.map((h) => h.title), ['Central bank keeps interest rate unchanged', 'Gold price falls by Rs 1,000 today']);
  assert.ok(afternoon[0].summary.length <= 300);
  assert.equal(afternoon[1].summary, 'Price dropped in local market.');

  // When show_summary is false, summary is omitted even if snippet exists.
  const noSummary = chooseHeadlines({ articles: [article(1, { snippet: 'Restricted text', show_summary: false })], pairs: [], shownBeforeMs: NOW - 5000, nowMs: NOW, slot: '15:00', settings });
  assert.equal(noSummary[0].summary, undefined);

  // At 10:00 (18h limit): article 5 (12h) is included.
  const morning = chooseHeadlines({ articles: [articles[4]], pairs: [], shownBeforeMs: NOW - 5000, nowMs: NOW, slot: '10:00', settings });
  assert.equal(morning.length, 1);
});

test('answers are read, and unavailable and incomplete ones are errors', () => {
  const body = (finishReason) => ({ candidates: [{ finishReason, content: { parts: [{ thought: true, text: 'hm' }, { text: '{}' }] } }] });
  assert.equal(answerText({ statusCode: 200, body: body('STOP') }), '{}');
  assert.throws(() => answerText({ statusCode: 200, body: body('MAX_TOKENS') }), /^Error: Incomplete/);
  assert.throws(() => answerText({ statusCode: 429, body: { error: { status: 'RESOURCE_EXHAUSTED' } } }), /^Error: No answer: HTTP 429/);
  assert.throws(() => answerText({ error: { message: 'timeout' } }), /^Error: No answer/);
});
