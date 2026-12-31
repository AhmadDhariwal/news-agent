import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  findCoveredHeadlines,
  matchHeadlines,
  removeRepeatedEvents,
} from '../../../src/matching/match.js';

const left = (...titles) =>
  removeRepeatedEvents(titles.map((title) => ({ title }))).map((h) => h.title);

test('headlines about one event from several publishers appear once', () => {
  assert.equal(
    left('Palestinian death toll from Gaza war passes 75,000', 'Gaza war death toll reaches 75,000')
      .length,
    1,
  );
  assert.equal(
    left('Seven Naga men shot dead in Manipur', "Seven killed by gunmen in India's Manipur").length,
    1,
  );
  assert.deepEqual(
    removeRepeatedEvents(
      [{ title: 'Gaza war death toll reaches 75,000' }],
      ['Palestinian death toll in Gaza passes 75,000'],
    ),
    [],
    'also when the reader saw it before',
  );
});

test('different events stay separate', () => {
  for (const pair of [
    ['Three killed in Karachi road accident', 'Three killed in Karachi factory fire'],
    ['Gold price rises by Rs 2,000', 'Gold price falls by Rs 2,000'],
    ['Gold rises by Rs 2,000 per tola', 'Silver rises by Rs 2,000 per tola'],
    ['Five killed in Lahore shooting', 'Seven killed in Lahore shooting'],
    ['Iran and US hold talks in Oman', 'Iran and US exchange fire near Hormuz'],
    ['Pakistan beat India in Asia Cup', 'Pakistan and India exchange prisoner lists'],
  ])
    assert.equal(left(...pair).length, 2, pair.join(' / '));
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
  assert.equal(
    count(
      [quake, story(2, 'Earthquake kills 1,200 people in northern Chile')],
      headline('Chile earthquake death toll reaches 1,200'),
    ),
    0,
  );
});

// Real headlines of 29 December 2026. The summaries are invented: text of publishers is never saved
// here.
const JAIPUR = [
  {
    id: 1,
    title:
      '’انگریزی سکھانے کے بہانے بلاتے تھے‘: بچوں کی فحش ویڈیوز بنانے کے الزام میں گرفتار امریکی شہری',
    snippet: 'پولیس نے جے پور میں رہنے والے ایک امریکی جوڑے کو حراست میں لیا۔',
  },
  {
    id: 2,
    title: '500 GB Of Child Porn, 10,000 Photos Found On Phones Of US Couple In Jaipur',
    snippet: 'Both were taken into custody by the police.',
  },
];

test('the same event in English and Urdu appears once: the US couple in Jaipur', () => {
  assert.deepEqual(
    removeRepeatedEvents(JAIPUR).map((h) => h.id),
    [1],
  );
  assert.deepEqual(
    removeRepeatedEvents([...JAIPUR].reverse()).map((h) => h.id),
    [2],
  );
  const others = [
    {
      id: 3,
      title: 'Two children hurt in Jaipur school bus accident',
      snippet: 'A US tourist helped them.',
    },
    { id: 4, title: 'امریکا کا کیوبا پر حملہ، صدر ٹرمپ کا اعلان', snippet: 'ہوانا میں دھماکے۔' },
    {
      id: 5,
      title: 'Kashmir hotel owners expect more tourists',
      snippet: 'Bookings from Delhi are up.',
    },
  ];
  assert.equal(removeRepeatedEvents([JAIPUR[0], ...others]).length, 4);
});

test('a headline about a story of this email is not repeated: the Kashmir avalanche', () => {
  const now = Date.parse('2026-12-29T12:00:00Z');
  const story = {
    published_ms: now,
    headline: 'Heavy snowfall causes widespread disruption in Kashmir and Gilgit-Baltistan',
    source_titles: ['Heavy snowfall disrupts life across Kashmir, Gilgit-Baltistan'],
    content_en: {
      headline: 'Heavy snowfall causes widespread disruption in Kashmir and Gilgit-Baltistan',
      what_happened:
        'Heavy snowfall has blocked roads. In Indian-occupied Kashmir, avalanches have led to deaths.',
    },
    content_ur: {
      headline: 'کشمیر اور گلگت بلتستان میں شدید برفباری سے نظام زندگی متاثر',
      what_happened: 'شدید برفباری سے سڑکیں بند ہیں۔ برفانی تودوں سے ہلاکتیں ہوئیں۔',
    },
  };
  const headline = (id, title, hours = 2) => ({
    id,
    title,
    snippet: '',
    published_ms: now - hours * 3600000,
  });
  const covered = findCoveredHeadlines(
    [story],
    [
      headline(
        1,
        "7-Year-Old Girl's Body Found After Avalanche In Kashmir, Number Of Dead Rises To 19",
      ),
      headline(
        2,
        'انڈیا کے زیرِ انتظام کشمیر میں برفانی تودہ گرنے سے چار فوجی ہلاک، سونمرگ میں 800 افراد پھنس گئے',
      ),
      headline(3, 'Three killed in Kashmir shooting'),
      headline(4, 'US: Powerful storm kills several people on East Coast'),
      headline(5, 'Avalanche kills two in Kashmir', 60),
    ],
  );
  assert.deepEqual([...covered], [1, 2]);
});

test('a later report or comment about a story of this email is not repeated either', () => {
  const now = Date.parse('2026-12-29T12:00:00Z');
  const story = (
    /** @type {string} */ headline,
    /** @type {string} */ what_happened,
    /** @type {string[]} */ source_titles,
  ) => ({
    published_ms: now,
    headline,
    source_titles,
    content_en: { headline, what_happened },
    content_ur: null,
  });
  const stories = [
    story(
      'US warplanes bomb military facilities in Havana, Cuba',
      'US warplanes bombed military facilities in Havana. President Donald Trump called Cuba a direct threat.',
      ['Trump orders US strikes on Cuba'],
    ),
    story(
      'India assures Bangladesh on Sheikh Hasina',
      'India told Bangladesh that Sheikh Hasina will not try to return.',
      ['Bangladesh gets assurance from India on Hasina'],
    ),
  ];
  stories.push(
    story(
      'Hacker steals code of two Google Gemini AI models in cloud environment breach',
      'Google said a hacker took the code of two models.',
      ['Google says code of two Gemini AI models was stolen'],
    ),
  );
  const titles = [
    "U.N. Security Council to hold emergency meeting on Trump's Cuba attack",
    'U.S. strikes on Cuba send ripples abroad. And, the science of keeping crime down',
    "Hasina's failed return poses a dilemma for India",
    'US-China Chip War Explained: What The Controls Mean For Nvidia And AI',
    "US removes CXMT from Pentagon's list of Chinese military companies, notice shows",
    'Trump says Russia and Ukraine to swap 1,400 prisoners before New Year',
    'India wins cricket series in Bangladesh',
    "Google Says Gemini AI Models' Code Stolen. Hacker Used Employee Credential",
    'Google opens AI office in Karachi',
  ];
  assert.deepEqual(
    [
      ...findCoveredHeadlines(
        stories,
        titles.map((title, id) => ({ id, title, snippet: '', published_ms: now })),
      ),
    ],
    [0, 1, 2, 7],
  );
});

test('hundreds of headlines are compared quickly, because n8n stops a step that is busy for too long', () => {
  const words =
    'Cuba Karachi Lahore minister court budget power storm market police school hospital river border trade team final phone satellite election'.split(
      ' ',
    );
  const line = (/** @type {number} */ n, /** @type {number} */ length) =>
    Array.from(
      { length },
      (_, i) => `${words[(n * 7 + i * i + i * n) % words.length]}${(n + i) % 9 === 0 ? n : ''}`,
    ).join(' ');
  const urdu = 'کراچی میں عدالت نے وزیر کے خلاف فیصلہ دیا اور پولیس نے بازار بند کر دیا۔ ';
  const text = (/** @type {number} */ n) => ({
    headline: line(n, 9),
    what_happened: line(n + 1, 60),
    reading: [line(n + 2, 300)],
  });
  const stories = Array.from({ length: 40 }, (_, n) => ({
    story_id: n,
    published_ms: 0,
    headline: line(n, 9),
    content_en: text(n),
    content_ur: { headline: urdu, what_happened: urdu.repeat(3), reading: [urdu.repeat(20)] },
  }));
  const headlines = Array.from({ length: 400 }, (_, n) => ({
    id: n,
    title: n % 3 ? line(n + 50, 10) : `${urdu} ${n}`,
    snippet: line(n, 40),
    published_ms: 0,
  }));
  const started = Date.now();
  matchHeadlines(stories, headlines);
  findCoveredHeadlines(stories, headlines);
  removeRepeatedEvents(headlines);
  assert.ok(Date.now() - started < 10000, `${Date.now() - started} ms`);
});
