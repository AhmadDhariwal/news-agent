import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canAutoMerge,
  extractDirections,
  extractNumbers,
  groupByPairs,
  similarity,
} from '../../../src/matching/dedupe.js';
import { planEdition } from '../../../src/editions/edition-plan.js';
import {
  countMajorPublishers,
  coverageFactor,
  editorialFactor,
  isGadgetNews,
  isLowPriorityTitle,
  maxPublishedAgeHours,
  rankGroups,
  scoreGroup,
  scoreStory,
} from '../../../src/editions/rank.js';

const plan = (stories, { slot = '15:00', settings = {} } = {}) =>
  planEdition(stories, {
    nowMs: NOW,
    slot,
    settings: { max_stories: 30, min_importance: 4, ...settings },
  }).chosen;
const NOW = Date.parse('2026-12-28T12:00:00Z');
const hoursAgo = (hours) => NOW - hours * 3600000;
const article = (id, extra = {}) => ({
  id,
  source_id: `s${id}`,
  region: 'pakistan',
  category_hint: 'pakistan',
  trust_weight: 1,
  published_ms: NOW,
  title: `News report ${id}`,
  ...extra,
});

test('similar titles score high in English and Urdu, others low', () => {
  assert.ok(
    similarity('pm sharif arrives in china for talks', 'pm sharif arrives in china for key talks') >
      0.7,
  );
  assert.ok(similarity('وزیر اعظم چین پہنچ گئے', 'وزیر اعظم شہباز چین پہنچ گئے') > 0.6);
  assert.ok(similarity('pm sharif arrives in china', 'gold price falls in karachi') < 0.15);
  assert.equal(similarity('', 'anything'), 0);
});

test('auto-merge refuses opposite directions, word-order flips and different numbers in English and Urdu', () => {
  // Opposite direction words must never auto-merge
  assert.equal(
    canAutoMerge('Gold price rises by Rs 2,000 per tola', 'Gold price falls by Rs 2,000 per tola'),
    false,
  );
  assert.equal(
    canAutoMerge('Pakistan beat India in final match', 'Pakistan lose to India in final match'),
    false,
  );
  assert.equal(
    canAutoMerge('Pakistan defeats India in T20 match', 'Pakistan defeated by India in T20 match'),
    false,
  );
  assert.equal(canAutoMerge('Pakistan beats India', 'India beats Pakistan'), false);
  assert.equal(
    canAutoMerge('سونے کی قیمت میں 2000 روپے اضافہ', 'سونے کی قیمت میں 2000 روپے کمی'),
    false,
  );
  assert.equal(canAutoMerge('پاکستان نے بھارت کو شکست دی', 'پاکستان کو بھارت سے شکست'), false);

  // Different numbers, number words or ordinals must never auto-merge (English & Urdu)
  assert.equal(
    canAutoMerge('Gold price rises by Rs 2,000 per tola', 'Gold price rises by Rs 1,500 per tola'),
    false,
  );
  assert.equal(
    canAutoMerge(
      'Pakistan wins first ODI against Australia',
      'Pakistan wins second ODI against Australia',
    ),
    false,
  );
  assert.equal(canAutoMerge('پاکستان نے پہلا میچ جیت لیا', 'پاکستان نے دوسرا میچ جیت لیا'), false);
  assert.equal(
    canAutoMerge('5 killed in Karachi road accident', '12 killed in Karachi road accident'),
    false,
  );
  assert.equal(
    canAutoMerge(
      'Two killed in Karachi road accident on Monday night',
      'Five killed in Karachi road accident on Monday night',
    ),
    false,
  );
  assert.equal(
    canAutoMerge(
      'Twenty-two injured in Quetta market blast',
      'Twenty-five injured in Quetta market blast',
    ),
    false,
  );
  assert.equal(
    canAutoMerge(
      'کراچی ٹریفک حادثے میں دو افراد جاں بحق',
      'کراچی ٹریفک حادثے میں پانچ افراد جاں بحق',
    ),
    false,
  );

  // Almost-identical titles with matching numbers, number words and direction words auto-merge
  assert.equal(
    canAutoMerge(
      'Strong earthquake hits northern Chile coast',
      'Strong earthquake hits the northern Chile coast',
    ),
    true,
  );
  assert.equal(
    canAutoMerge('Gold price rises by Rs 2,000 per tola', 'Gold price rises by Rs 2000 per tola'),
    true,
  );
  assert.equal(
    canAutoMerge('سونے کی قیمت میں 2000 روپے اضافہ', 'سونے کی قیمت میں ۲۰۰۰ روپے اضافہ'),
    true,
  );
  assert.equal(
    canAutoMerge(
      'Two killed in Karachi road accident on Monday night',
      'Two killed in the Karachi road accident on Monday night',
    ),
    true,
  );
  assert.deepEqual(extractNumbers('Rs 2,000 in 2nd match and پہلا'), ['1', '2', '2000']);
  assert.deepEqual(extractNumbers('Two killed, five injured, twenty-five missing'), [
    '2',
    '25',
    '5',
  ]);
  assert.deepEqual(extractNumbers('دو افراد جاں بحق اور پانچ زخمی'), ['2', '5']);
  assert.deepEqual(extractDirections('سونے کی قیمت میں اضافہ'), ['up']);
  assert.deepEqual(extractDirections('سونے کی قیمت میں کمی'), ['down']);
});

test('linked pairs become one group, even through a chain', () => {
  const groups = groupByPairs(
    [1, 2, 3, 4].map((id) => article(id)),
    [
      { a: 1, b: 2 },
      { a: 2, b: 3 },
      { a: 4, b: 99 },
    ],
  );
  assert.deepEqual(
    groups.map((g) => g.map((a) => a.id)),
    [[1, 2, 3], [4]],
  );
});

test('score rises with independent publishers, trust and freshness, and counts one publisher as one source', () => {
  const base = scoreGroup([article(1, { source_id: 'geo', publisher: 'geo-jang' })], NOW, {});
  assert.ok(
    scoreGroup(
      [
        article(1, { source_id: 'geo', publisher: 'geo-jang' }),
        article(2, { source_id: 'aaj-en', publisher: 'aaj' }),
      ],
      NOW,
      {},
    ) > base,
  );
  assert.equal(
    scoreGroup(
      [
        article(1, { source_id: 'geo', publisher: 'geo-jang' }),
        article(2, { source_id: 'geo-business', publisher: 'geo-jang' }),
        article(3, { source_id: 'jang', publisher: 'geo-jang' }),
      ],
      NOW,
      {},
    ),
    base,
  );
  assert.equal(
    scoreGroup([article(1, { source_id: 's1' }), article(2, { source_id: 's1' })], NOW, {}),
    base,
  );
  assert.ok(scoreGroup([article(1, { trust_weight: 1.4 })], NOW, {}) > base);
  assert.ok(scoreGroup([article(1, { published_ms: NOW - 86400000 })], NOW, {}) < base);
});

test('breaking news ranks above lists, yearly round-ups and trivia without misclassifying serious news', () => {
  assert.ok(
    editorialFactor('Breaking: Central bank cuts policy rate') >
      editorialFactor('Parliament passes bill'),
  );
  // Serious news mentioning years, "last year", "year-end", "viral video", or "developing
  // countries" must stay normal
  for (const normal of [
    'سال 2026 کا بجٹ قومی اسمبلی سے منظور',
    'گزشتہ سال کے مقابلے میں مہنگائی میں اضافہ',
    'سال 2027 میں عام انتخابات کا اعلان',
    'Year-end inflation hits 12pc',
    'Viral video leads to arrest of police officer',
    'Developing countries demand climate funds',
  ]) {
    assert.equal(isLowPriorityTitle(normal), false, normal);
    assert.equal(editorialFactor(normal), 1, normal);
  }
  for (const low of [
    'Top 10 smartphones to buy in 2026',
    'Year in Review 2026: Biggest viral moments',
    'Year-end roundup: top moments',
    'Daily Horoscope for December 29',
    'Wordle hint and answer for today',
    'سال 2026 کی اہم جھلکیاں',
    'آج کا دن کیسا رہے گا',
  ]) {
    assert.equal(isLowPriorityTitle(low), true, low);
    assert.ok(editorialFactor(low) < 0.5, low);
  }
  const breaking = [
    article(1, { title: 'Breaking: Strong earthquake hits coastal city', trust_weight: 1 }),
  ];
  const list = [article(2, { title: 'Top 10 movies of 2026', trust_weight: 1.4 })];
  const roundup = [
    article(3, { title: 'Year in Review 2026: Tech highlights', trust_weight: 1.4 }),
  ];
  const trivia = [
    article(4, { title: 'Daily Horoscope and zodiac predictions', trust_weight: 1.4 }),
  ];
  const ranked = rankGroups([list, roundup, trivia, breaking], {
    nowMs: NOW,
    limit: 4,
    minPerRegion: 4,
    categoryWeights: {},
  });
  assert.equal(ranked[0][0].id, 1);

  // An importance 9 story must never lose to an importance 4 story because of a title pattern
  const major = {
    id: 'major',
    category: 'world',
    importance: 9,
    published_ms: hoursAgo(1),
    headline: 'Top 10 economies agree on emergency trade treaty',
  };
  const minor = {
    id: 'minor',
    category: 'pakistan',
    importance: 4,
    published_ms: hoursAgo(1),
    headline: 'Breaking: Local council adjusts parking fee',
  };
  assert.ok(scoreStory(major, NOW) > scoreStory(minor, NOW));
  const ordered = plan([minor, major]);
  assert.deepEqual(
    ordered.map((s) => s.id),
    ['major', 'minor'],
  );
});

test('ranking keeps the limit and leaves room for quieter regions', () => {
  const groups = [
    ...Array.from({ length: 50 }, (_, i) => [article(i + 1, { trust_weight: 1.4 })]),
    [article(90, { region: 'europe', trust_weight: 0.5 })],
  ];
  const ranked = rankGroups(groups, {
    nowMs: NOW,
    limit: 40,
    minPerRegion: 3,
    categoryWeights: {},
  });
  assert.equal(ranked.length, 40);
  assert.ok(ranked.some(([a]) => a.region === 'europe'));
});

test('freshness limits apply to final story choice and are configurable, combining importance with age', () => {
  const settings = {
    edition_max_age_hours: { '10:00': 18, default: 8 },
    major_story_max_age_hours: 24,
    major_story_min_importance: 8,
  };
  assert.equal(maxPublishedAgeHours('10:00', 5, settings), 18);
  assert.equal(maxPublishedAgeHours('15:00', 5, settings), 8);
  assert.equal(maxPublishedAgeHours('15:00', 8, settings), 24);
  assert.equal(maxPublishedAgeHours('10:00', null, settings), 18);
  assert.equal(maxPublishedAgeHours('15:00', null, settings), 8);

  const custom = {
    edition_max_age_hours: { '10:00': 12, '15:00': 6, default: 5 },
    major_story_max_age_hours: 30,
    major_story_min_importance: 9,
  };
  assert.equal(maxPublishedAgeHours('15:00', 8, custom), 6);
  assert.equal(maxPublishedAgeHours('15:00', 9, custom), 30);

  const stories = [
    {
      id: 'fresh-7',
      category: 'pakistan',
      importance: 7,
      published_ms: hoursAgo(1),
      headline: 'Fresh breaking talks',
    },
    {
      id: 'old-major-8',
      category: 'world',
      importance: 8,
      published_ms: hoursAgo(20),
      headline: 'Yesterday major summit',
    },
    {
      id: 'too-old-major-9',
      category: 'world',
      importance: 9,
      published_ms: hoursAgo(25),
      headline: 'Two-day-old summit',
    },
    {
      id: 'mid-age-6',
      category: 'business',
      importance: 6,
      published_ms: hoursAgo(14),
      headline: 'Overnight market update',
    },
    {
      id: 'weak-3',
      category: 'sport',
      importance: 3,
      published_ms: hoursAgo(0.5),
      headline: 'Minor trivia item',
    },
  ];

  // At 15:00 (8h normal, 24h for importance >= 8): mid-age-6 (14h), too-old-major-9 (25h) and
  // weak-3 (imp 3) are excluded.
  // The most important story leads, also when it is older. For the other stories importance is
  // combined with age.
  const afternoon = plan(stories, { settings });
  assert.deepEqual(
    afternoon.map((s) => s.id),
    ['old-major-8', 'fresh-7'],
  );
  assert.ok(scoreStory(stories[0], NOW) > scoreStory(stories[1], NOW));

  // At 10:00 (18h normal): mid-age-6 (14h) is included, while too-old-major-9 and weak-3 stay
  // excluded.
  const morning = plan(stories, { slot: '10:00', settings });
  assert.deepEqual(
    morning.map((s) => s.id),
    ['old-major-8', 'fresh-7', 'mid-age-6'],
  );
});

test('an edition is never filled with old or weak news', () => {
  const make = (category, importance, ageHours = 1) => ({
    category,
    importance,
    published_ms: hoursAgo(ageHours),
    headline: 'Solid news update',
  });
  const sparse = [
    make('pakistan', 6, 1),
    make('world', 5, 2),
    make('business', 6, 12),
    make('sport', 3, 1),
    make('entertainment', 2, 1),
  ];
  assert.equal(plan(sparse).length, 2);
});

test('several independent major publishers raise a story, but one publisher or one agency report counts once', () => {
  const by = (publisher, extra = {}) => ({
    source_id: publisher,
    publisher,
    is_major: true,
    ...extra,
  });
  assert.equal(countMajorPublishers([by('geo-jang'), by('geo-jang'), by('bbc')]), 2);
  assert.equal(
    countMajorPublishers([
      by('a', { agency: 'AFP' }),
      by('b', { agency: 'AFP' }),
      by('c', { agency: 'Reuters' }),
    ]),
    2,
  );
  assert.equal(
    countMajorPublishers([
      by('bbc'),
      by('bbc', { agency: 'AFP' }),
      by('small', { is_major: false }),
    ]),
    1,
  );
  assert.equal(coverageFactor(1), 1);
  assert.ok(coverageFactor(3) > coverageFactor(2) && coverageFactor(20) === coverageFactor(5));
  const story = (id, major_count) => ({
    story_id: id,
    category: 'world',
    importance: 6,
    published_ms: hoursAgo(1),
    headline: 'Solid news update',
    major_count,
  });
  assert.deepEqual(
    plan([story(1, 1), story(2, 4)]).map((s) => s.story_id),
    [2, 1],
  );
});

test('routine gadget news is recognised, other technology news is not', () => {
  for (const title of [
    'Samsung Galaxy A57 specs leaked ahead of launch',
    'Vivo X300 price in Pakistan and features',
    'Infinix Note 60 battery and camera details',
  ])
    assert.equal(isGadgetNews(title), true, title);
  for (const title of [
    'PTA blocks 2 million stolen phones',
    'Apple fined 500 million euros by the EU',
    'Pakistan launches first 5G auction',
  ])
    assert.equal(isGadgetNews(title), false, title);
});
