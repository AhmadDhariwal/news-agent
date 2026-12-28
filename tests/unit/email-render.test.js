import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { escapeHtml, renderEmail } from '../../src/email-render.js';

const template = await readFile(new URL('../../templates/newsletter.html', import.meta.url), 'utf8');
const en = { headline: 'Rain in Karachi', what_happened: 'It rained.', why_it_matters: 'Roads are slow.', background: null, conflicting_reports: null };
const ur = { headline: 'کراچی میں بارش', what_happened: 'بارش ہوئی۔', why_it_matters: 'سفر سست ہے۔', background: null, conflicting_reports: null };
const story = (extra = {}) => ({
  category: 'pakistan', is_update: false, what_changed: null, is_ai: true, en, ur, image_url: null,
  published_ms: Date.parse('2026-12-28T04:30:00Z'), sources: [{ name: 'Geo News', title: 'T', url: 'https://www.geo.tv/a?x=1&y=2' }], ...extra,
});
const render = (extra = {}) => renderEmail({
  date: '2026-12-28', slot: '10:00', is_test: false, stories: [story()], headlines: [], poem: null,
  categories: [{ id: 'pakistan', name_en: 'Pakistan', name_ur: 'پاکستان' }, { id: 'world', name_en: 'World', name_ur: 'دنیا' }], ...extra,
}, template);

test('a normal edition has every part and no unfilled placeholder', () => {
  const { html, text, subject } = render({ stories: [story(), story({ category: 'world' })] });
  assert.equal(subject, '10:00 Brief: Rain in Karachi');
  for (const part of ['28 December 2026', 'dir="rtl"', 'max-width:600px', '28 Dec, 09:30 PKT', '>World ', 'href="https://www.geo.tv/a?x=1&amp;y=2"']) assert.ok(html.includes(part), part);
  assert.doesNotMatch(html, /\{\{|undefined|null/);
  assert.match(text, /https:\/\/www\.geo\.tv\/a\?x=1&y=2/);
});

test('feed and AI text cannot add HTML, scripts or unsafe links', () => {
  const evil = '<script>alert(1)</script><img src=x onerror="x()">\' {{footer}} $&';
  const bad = story({ en: { ...en, headline: evil, what_happened: evil }, image_url: 'javascript:alert(1)', sources: [{ name: evil, title: evil, url: 'javascript:alert(1)' }] });
  const { html } = render({ stories: [bad], headlines: [{ source: evil, title: evil, url: 'data:text/html,x', language: 'en' }] });
  assert.doesNotMatch(html, /<script|<img|href="(?!https?:)|javascript:/i);
  assert.ok(html.includes('{{footer}} $&amp;'));
  assert.equal(escapeHtml('a\u202Eb"\''), 'ab&quot;&#39;');
});

test('a headline cannot add lines to the subject', () => {
  assert.doesNotMatch(render({ stories: [story({ en: { ...en, headline: 'A\r\nBcc: x@example.com' } })] }).subject, /[\r\n]/);
});

test('updates, fallback stories, test mode and poems are labelled', () => {
  const poem = { poet: 'غالب', title: null, body: 'سطر ایک\nسطر دو', source_url: 'https://ur.wikisource.org/wiki/x' };
  const { html, text, subject } = render({ is_test: true, poem, stories: [story({ is_update: true, what_changed: 'More rain', is_ai: false, ur: null })] });
  for (const part of ['UPDATE', 'More rain', 'not explained by AI', 'TEST EMAIL', 'سطر ایک<br>سطر دو']) assert.ok(html.includes(part), part);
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
  const headlines = Array.from({ length: 30 }, (_, i) => ({ source: 'BBC', title: `سرخی ${i} `.repeat(12), url: `https://bbc.com/${i}`, language: 'ur' }));
  const { html, storyCount, headlineCount } = render({ stories: Array.from({ length: 40 }, () => story({ ur: long })), headlines });
  assert.ok(Buffer.byteLength(html) <= 100 * 1024);
  assert.ok(storyCount >= 12 && storyCount < 40, String(storyCount));
  assert.equal(headlineCount, 0);
});

test('a story with Urdu text only has a headline, a subject and no empty English part', () => {
  const story = { category: 'world', is_update: false, what_changed: null, is_ai: false, en: null, image_url: null, published_ms: 0,
    ur: { headline: 'اردو سرخی', what_happened: '', why_it_matters: null, background: null, conflicting_reports: null }, sources: [] };
  const email = renderEmail({ date: '2026-12-29', slot: '10:00', is_test: false, categories: [], stories: [story], headlines: [], poem: null }, '{{subject}}{{body}}');
  assert.equal(email.subject, '10:00 Brief: اردو سرخی');
  assert.ok(!email.html.includes('<h2'));
  assert.ok(!/undefined|null/.test(email.html + email.text));
});
