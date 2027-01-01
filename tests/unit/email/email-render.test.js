import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { escapeHtml, renderEmail } from '../../../src/email/email-render.js';

const template = await readFile(
  new URL('../../../templates/newsletter.html', import.meta.url),
  'utf8',
);
const en = {
  headline: 'Rain in Karachi',
  what_happened: 'It rained.',
  why_it_matters: 'Roads are slow.',
  background: null,
  conflicting_reports: null,
};
const ur = {
  headline: 'کراچی میں بارش',
  what_happened: 'بارش ہوئی۔',
  why_it_matters: 'سفر سست ہے۔',
  background: null,
  conflicting_reports: null,
};
const story = (extra = {}) => ({
  category: 'pakistan',
  is_update: false,
  what_changed: null,
  is_ai: true,
  en,
  ur,
  image_url: null,
  published_ms: Date.parse('2026-12-28T04:30:00Z'),
  sources: [{ name: 'Geo News', title: 'T', url: 'https://www.geo.tv/a?x=1&y=2' }],
  ...extra,
});
const render = (extra = {}) =>
  renderEmail(
    {
      date: '2026-12-28',
      slot: '10:00',
      is_test: false,
      stories: [story()],
      headlines: [],
      poem: null,
      categories: [
        { id: 'pakistan', name_en: 'Pakistan', name_ur: 'پاکستان' },
        { id: 'world', name_en: 'World', name_ur: 'دنیا' },
      ],
      ...extra,
    },
    template,
  );

test('a normal edition has every part, 31px Urdu line height, phone-safe layout and no unfilled placeholder', () => {
  const { html, text, subject } = render({ stories: [story(), story({ category: 'world' })] });
  assert.equal(subject, '10:00 Brief: Rain in Karachi');
  for (const part of [
    '28 December 2026',
    'dir="rtl"',
    'max-width:600px',
    'width="100%"',
    'line-height:31px',
    'overflow-wrap:break-word',
    '28 Dec, 09:30 PKT',
    '>World ',
    'href="https://www.geo.tv/a?x=1&amp;y=2"',
  ])
    assert.ok(html.includes(part), part);
  assert.ok(!html.includes('line-height:38px'));
  assert.doesNotMatch(html, /\{\{|undefined|null/);
  assert.match(text, /https:\/\/www\.geo\.tv\/a\?x=1&y=2/);
});

test('why_it_matters is omitted from HTML and text when null or repeating the story', () => {
  const repeating = story({
    en: {
      headline: 'Gold price rises',
      what_happened: 'Gold price rose in Karachi.',
      why_it_matters: 'Gold price rose in Karachi.',
    },
    ur: {
      headline: 'سونے کی قیمت میں اضافہ',
      what_happened: 'کراچی میں سونے کی قیمت بڑھ گئی۔',
      why_it_matters: null,
    },
  });
  const { html, text } = render({ stories: [repeating] });
  assert.ok(!html.includes('Why it matters:'));
  assert.ok(!html.includes('اہمیت:'));
  assert.ok(!text.includes('Why it matters:'));
  assert.ok(!text.includes('اہمیت:'));
});

test('allowed headline_only RSS summaries render unchanged up to 300 chars and escaped, without showing disallowed ones', () => {
  const { html, text } = render({
    stories: [],
    headlines: [
      {
        source: 'BBC World',
        title: 'Talks resume',
        url: 'https://www.bbc.com/news/1',
        language: 'en',
        summary: 'Envoys met in Geneva & agreed on a truce.',
      },
      {
        source: 'BBC Urdu',
        title: 'مذاکرات بحال',
        url: 'https://www.bbc.com/urdu/1',
        language: 'ur',
        summary: 'جنیوا میں وفود کی ملاقات ہوئی۔',
      },
      { source: 'NPR', title: 'Market closes flat', url: 'https://www.npr.org/1', language: 'en' },
    ],
  });
  assert.ok(html.includes('Envoys met in Geneva &amp; agreed on a truce.'));
  assert.ok(html.includes('جنیوا میں وفود کی ملاقات ہوئی۔'));
  assert.ok(text.includes('Envoys met in Geneva & agreed on a truce.'));
  assert.ok(text.includes('Market closes flat (NPR)'));
});

test('feed and AI text cannot add HTML, scripts or unsafe links', () => {
  const evil = '<script>alert(1)</script><img src=x onerror="x()">\' {{footer}} $&';
  const bad = story({
    en: { ...en, headline: evil, what_happened: evil },
    image_url: 'javascript:alert(1)',
    sources: [{ name: evil, title: evil, url: 'javascript:alert(1)' }],
  });
  const { html } = render({
    stories: [bad],
    headlines: [
      { source: evil, title: evil, summary: evil, url: 'data:text/html,x', language: 'en' },
    ],
  });
  assert.doesNotMatch(html, /<script|<img|href="(?!https?:)|javascript:/i);
  assert.ok(html.includes('{{footer}} $&amp;'));
  assert.equal(escapeHtml('a\u202Eb"\''), 'ab&quot;&#39;');
});

test('a headline cannot add lines to the subject', () => {
  assert.doesNotMatch(
    render({ stories: [story({ en: { ...en, headline: 'A\r\nBcc: x@example.com' } })] }).subject,
    /[\r\n]/,
  );
});

test('updates, fallback stories, test mode and poems are labelled', () => {
  const poem = {
    poet: 'غالب',
    title: null,
    body: 'سطر ایک\nسطر دو',
    source_url: 'https://ur.wikisource.org/wiki/x',
  };
  const { html, text, subject } = render({
    is_test: true,
    poem,
    stories: [
      story({ is_update: true, what_changed: 'Two roads are closed', is_ai: false, ur: null }),
    ],
  });
  for (const part of [
    'UPDATE',
    'Two roads are closed',
    'not explained by AI',
    'TEST EMAIL',
    'سطر ایک<br>سطر دو',
  ])
    assert.ok(html.includes(part), part);
  assert.ok(subject.startsWith('[TEST] '));
  assert.ok(text.includes('غالب'));
});

test('an empty edition says there are no major updates', () => {
  const { html, text, subject } = render({ stories: [] });
  assert.match(html, /No major updates/);
  assert.match(text, /No major updates/);
  assert.match(subject, /No major updates/);
});

test('the email stays under 100 KB and reports what was left out', () => {
  const long = { ...ur, what_happened: 'بارش '.repeat(170), background: 'بارش '.repeat(95) };
  const headlines = Array.from({ length: 30 }, (_, i) => ({
    source: 'BBC',
    title: `سرخی ${i} `.repeat(12),
    url: `https://bbc.com/${i}`,
    language: 'ur',
  }));
  const { html, storyCount, headlineCount, storyIndexes } = render({
    stories: Array.from({ length: 40 }, () => story({ ur: long })),
    headlines,
  });
  assert.ok(Buffer.byteLength(html) <= 100 * 1024);
  assert.ok(storyCount >= 12 && storyCount < 40, String(storyCount));
  assert.deepEqual([storyIndexes[0], storyIndexes.length], [0, storyCount]);
  assert.equal(headlineCount, 0);
});

test('a story with Urdu text only has a headline, a subject and no empty English part', () => {
  const story = {
    category: 'world',
    is_update: false,
    what_changed: null,
    is_ai: false,
    en: null,
    image_url: null,
    published_ms: 0,
    ur: {
      headline: 'اردو سرخی',
      what_happened: '',
      why_it_matters: null,
      background: null,
      conflicting_reports: null,
    },
    sources: [],
  };
  const email = renderEmail(
    {
      date: '2026-12-29',
      slot: '10:00',
      is_test: false,
      categories: [],
      stories: [story],
      headlines: [],
      poem: null,
    },
    '{{subject}}{{body}}',
  );
  assert.equal(email.subject, '10:00 Brief: اردو سرخی');
  assert.ok(!email.html.includes('<h2'));
  assert.ok(!/undefined|null/.test(email.html + email.text));
});

test('30 full stories fit into one email, headlines go first, then the least important stories', () => {
  const full = (rank) =>
    story({
      rank,
      en: { ...en, what_happened: 'word '.repeat(75) },
      ur: { ...ur, what_happened: 'لفظ '.repeat(85) },
      read_also: [{ name: 'BBC World', title: 'T', url: 'https://bbc.com/1' }],
    });
  const thirty = render({ stories: Array.from({ length: 30 }, (_, i) => full(i)) });
  assert.equal(thirty.storyCount, 30, `${Buffer.byteLength(thirty.html)} bytes`);
  const fifty = render({ stories: Array.from({ length: 50 }, (_, i) => full(i)) });
  assert.ok(
    fifty.storyIndexes.includes(0) &&
      !fifty.storyIndexes.includes(1) &&
      fifty.storyIndexes.includes(49),
    'the lead stays, the weakest goes',
  );
});

test('the email starts with a list, groups World by region, and the text version has the same stories', () => {
  const world = (headline, world_region, country) =>
    story({
      category: 'world',
      world_region,
      country,
      en: { ...en, headline, background: 'Only for the lead.' },
    });
  const { html, text } = render({
    stories: [
      story({ en: { ...en, background: 'Lead background.' } }),
      story({ en: { ...en, headline: 'Second story' } }),
      world('Vote in Kenya', 'africa', 'Kenya'),
      world('Talks in Oman', 'middle-east', 'Oman'),
    ],
  });
  assert.ok(html.indexOf('In this edition') < html.indexOf('<h2'));
  assert.match(html, /<b>World<\/b> \(2\): Vote in Kenya/);
  for (const part of ['Africa', 'Middle East', '<b>Kenya</b>', 'Lead background.'])
    assert.ok(html.includes(part), part);
  assert.ok(!html.includes('Only for the lead.') && !text.includes('Only for the lead.'));
  for (const part of [
    'IN THIS EDITION',
    'Second story',
    'Vote in Kenya',
    'Talks in Oman',
    '--- Africa ---',
  ])
    assert.ok(text.includes(part), part);
});

test('source labels, "Read also" links and updates with a reason are shown', () => {
  const one = story({
    is_update: true,
    what_changed: null,
    sources: [
      {
        name: 'The White House',
        title: 'T',
        url: 'https://www.whitehouse.gov/a',
        label: 'government',
      },
    ],
    read_also: [{ name: 'TASS', title: 'T', url: 'https://tass.com/1', label: 'state' }],
  });
  const { html, text } = render({ stories: [one] });
  assert.ok(
    html.includes('</a> (government source)') &&
      html.includes('Read also: <a href="https://tass.com/1"') &&
      html.includes('(state-controlled)'),
  );
  assert.ok(text.includes('Read also, TASS (state-controlled): https://tass.com/1'));
  assert.ok(
    !html.includes('UPDATE') && !text.includes('UPDATE'),
    'no label without a named change',
  );
});
