// Cards of BBC, DW, NPR and NDTV on the website. All texts are invented.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkCards } from '../../../src/matching/cards.js';

const NOW = Date.parse('2026-12-31T10:00:00Z');
const HOUR = 3600000;
const story = (story_id, headline, what_happened, over = {}) => ({
  story_id,
  event_id: null,
  published_ms: NOW - 2 * HOUR,
  content_en: { headline, what_happened },
  content_ur: null,
  ...over,
});
const headline = (id, title, over = {}) => ({
  id,
  title,
  snippet: '',
  language: 'en',
  published_ms: NOW - HOUR,
  ...over,
});
const shownIds = (checks) =>
  checks.filter(({ shown }) => shown).map(({ article_id }) => article_id);

test('a card is never shown for an event that already has a story', () => {
  const stories = [
    story(
      1,
      'Avalanche buries village in Neelum valley, 60 feared dead',
      'Rescue teams in Neelum valley searched for 60 people after an avalanche on Tuesday.',
    ),
    story(
      2,
      'Velmora parliament elects Dara Quist as speaker',
      'Lawmakers in Velmora chose Dara Quist as speaker on Monday.',
    ),
  ];
  const headlines = [
    headline(10, 'Neelum valley avalanche: rescuers search for 60 missing villagers'),
    headline(11, 'Dara Quist elected speaker of the Velmora parliament'),
    headline(12, 'Harbour strike stops ferries in Ostrava'),
    headline(13, 'Comet seen over the southern sky for the first time in 80 years'),
  ];
  const checks = checkCards(stories, headlines);
  assert.deepEqual(shownIds(checks), [12, 13]);
  assert.deepEqual(
    checks.map(({ article_id, shown }) => [article_id, shown]),
    [
      [10, false],
      [11, false],
      [12, true],
      [13, true],
    ],
  );
  // A clear match also names its story.
  assert.equal(checks.find(({ article_id }) => article_id === 11).story_id, 2);
  // Without stories every headline may be a card.
  assert.deepEqual(shownIds(checkCards([], headlines)), [10, 11, 12, 13]);
});

test('two cards never tell the same event, and lists and pictures are no cards', () => {
  const headlines = [
    headline(20, 'Harbour strike stops ferries in Ostrava', { published_ms: NOW - 3 * HOUR }),
    headline(21, 'Ostrava harbour strike stops all ferries for a second day'),
    headline(22, 'Top 10 moments of the year in sport'),
    headline(23, 'In pictures: snow falls on the old town'),
  ];
  // The newest report of an event stays.
  assert.deepEqual(shownIds(checkCards([], headlines)), [21]);
});

test('only BBC, DW, NPR and NDTV give cards, and only BBC and DW show their own summary', () => {
  const sources = JSON.parse(
    readFileSync(new URL('../../../config/sources.json', import.meta.url), 'utf8'),
  );
  const cards = sources.filter((source) => source.web_card);
  assert.deepEqual(
    cards.map(({ id, web_card, show_summary }) => [id, web_card, show_summary]),
    [
      ['bbc-world', 'BBC', true],
      ['bbc-urdu', 'BBC', true],
      ['dw', 'DW', true],
      ['npr', 'NPR', false],
      ['ndtv', 'NDTV', false],
      ['dw-urdu', 'DW', true],
    ],
  );
  // Never sent to Gemini.
  assert.ok(cards.every((source) => source.ai_mode === 'headline_only' && source.enabled));
});
