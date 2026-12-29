import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isRedundantWhyItMatters, onlyAiAllowed, validateTriage, validateWriting, WRITING_SCHEMA } from '../../src/ai-schema.js';

const known = { articleIds: [1, 2, 3], storyIds: [50], categories: ['world', 'sport'] };
const story = (extra = {}) => ({ article_ids: [1, 2], existing_story_id: null, category: 'world', importance: 5, status: 'new', ...extra });
const triage = (...stories) => validateTriage(JSON.stringify({ stories }), known);
const rest = story({ article_ids: [3], existing_story_id: 50, status: 'development' });

test('only sources marked "full" can reach Gemini', () => {
  const input = ['full', 'headline_only', 'disabled', undefined, 'FULL'].map((ai_mode, id) => ({ id, ai_mode }));
  assert.deepEqual(onlyAiAllowed(input).map((a) => a.id), [0]);
});

test('a correct sorting answer is accepted', () => {
  assert.equal(triage(story(), rest).length, 2);
});

test('sorting answers with invented, repeated or missing IDs are refused', () => {
  assert.throws(() => triage(story({ article_ids: [1, 2, 99] }), rest), /unknown or used twice/);
  assert.throws(() => triage(story(), story({ article_ids: [2, 3] })), /unknown or used twice/);
  assert.throws(() => triage(story()), /missing from the answer: 3/);
  assert.throws(() => triage(story(), { ...rest, existing_story_id: 51 }), /Story 51 is unknown/);
});

test('sorting answers with wrong values are refused', () => {
  for (const bad of [{ category: 'politics' }, { importance: 11 }, { importance: 2.5 }, { status: 'old' }, { status: 'repeat' }, { article_ids: [] }]) {
    assert.throws(() => triage(story(bad), rest), JSON.stringify(bad));
  }
  for (const text of ['', 'no json', '{}', 'null', '{"stories":[null]}']) assert.throws(() => validateTriage(text, known), text);
});

const english = { headline: 'Rain in Karachi', what_happened: 'It rained. Roads closed.', why_it_matters: 'Travel is slow.', background: null, conflicting_reports: '' };
const urdu = { headline: 'کراچی میں بارش', what_happened: 'بارش ہوئی۔ سڑکیں بند ہیں۔', why_it_matters: 'سفر سست ہے۔', background: null, conflicting_reports: null };
const writing = (extra = {}) => validateWriting(JSON.stringify({ stories: [{ story_ref: 7, what_changed: null, english, urdu, ...extra }] }), [7]);

test('a correct written story is accepted and empty text becomes null', () => {
  assert.equal(writing()[0].english.conflicting_reports, null);
});

test('why_it_matters is optional in schema, validation and prompt, and dropped when it repeats the story', () => {
  const enSchema = WRITING_SCHEMA.properties.stories.items.properties.english;
  assert.deepEqual(enSchema.properties.why_it_matters.type, ['string', 'null']);
  assert.ok(!enSchema.required.includes('why_it_matters'));

  const prompt = readFileSync(new URL('../../prompts/editor.md', import.meta.url), 'utf8');
  assert.match(prompt, /why_it_matters:.*optional/i);
  assert.match(prompt, /repeat/i);

  // Null, empty or omitted why_it_matters are all accepted
  const noWhyEn = { headline: english.headline, what_happened: english.what_happened };
  const noWhyUr = { headline: urdu.headline, what_happened: urdu.what_happened, why_it_matters: null };
  const parsed = writing({ english: noWhyEn, urdu: noWhyUr })[0];
  assert.equal(parsed.english.why_it_matters, null);
  assert.equal(parsed.urdu.why_it_matters, null);

  // Repetitive why_it_matters is removed in English and Urdu; real consequence is kept
  assert.equal(isRedundantWhyItMatters('Roads closed after rain in Karachi.', english.headline, english.what_happened), true);
  assert.equal(isRedundantWhyItMatters('Travel is slow.', english.headline, english.what_happened), false);
  const repeated = writing({
    english: { ...english, why_it_matters: 'Roads closed because it rained in Karachi.' },
    urdu: { ...urdu, why_it_matters: 'کراچی میں بارش ہوئی اور سڑکیں بند ہیں۔' },
  })[0];
  assert.equal(repeated.english.why_it_matters, null);
  assert.equal(repeated.urdu.why_it_matters, null);
});

test('written stories with links, gaps, wrong language or wrong IDs are refused', () => {
  assert.throws(() => writing({ english: { ...english, what_happened: 'See https://evil.example' } }), /contains a link/);
  assert.throws(() => writing({ english: { ...english, headline: ' ' } }), /headline is missing/);
  assert.throws(() => writing({ urdu: english }), /wrong language/);
  assert.throws(() => writing({ english: urdu }), /wrong language/);
  assert.throws(() => writing({ english: { ...english, headline: 'x'.repeat(161) } }), /too long/);
  assert.throws(() => writing({ story_ref: 8 }), /unknown or used twice/);
  assert.throws(() => validateWriting('{"stories":[]}', [7]), /missing from the answer: 7/);
});

test('letters of other scripts are refused, and the last try keeps the correct stories', () => {
  const english = { headline: 'Visit by Miguel Díaz', what_happened: 'He came.', why_it_matters: 'It matters.', background: null, conflicting_reports: null };
  const urdu = { headline: 'میگوئل کا دورہ', what_happened: 'وہ آئے۔ 5 بجے (AFP)', why_it_matters: 'یہ اہم ہے۔', background: null, conflicting_reports: null };
  const good = { story_ref: 1, what_changed: null, english, urdu };
  const bad = { story_ref: 2, what_changed: null, english, urdu: { ...urdu, what_happened: 'میگوয়েল آئے۔' } };
  const text = JSON.stringify({ stories: [good, bad] });
  assert.throws(() => validateWriting(text, [1, 2]), /another script/);
  assert.deepEqual(validateWriting(text, [1, 2], { keepValid: true }).map((s) => s.story_ref), [1]);
  assert.throws(() => validateWriting(JSON.stringify({ stories: [bad] }), [2], { keepValid: true }), /No story/);
});

test('sorting: a forgotten article is an error first, and waits for the next edition in the last try', () => {
  const text = JSON.stringify({ stories: [{ article_ids: [1], existing_story_id: null, category: 'world', importance: 5, status: 'new' }] });
  const known = { articleIds: [1, 2], storyIds: [], categories: ['world'] };
  assert.throws(() => validateTriage(text, known), /missing from the answer: 2/);
  assert.equal(validateTriage(text, known, { allowMissing: true }).length, 1);
  assert.throws(() => validateTriage('{"stories": []}', known, { allowMissing: true }), /missing/);
});
