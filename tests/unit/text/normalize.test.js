import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canonicalizeUrl,
  decodeEntities,
  htmlToText,
  normalizeTitle,
  parseFeedDate,
  safeUrl,
  truncate,
} from '../../../src/text/normalize.js';

test('canonical URLs ignore tracking, www, fragments, order and trailing slashes', () => {
  const expected = 'https://dawn.com/news/1?a=1&b=2';
  assert.equal(canonicalizeUrl('http://www.Dawn.com/news/1/?b=2&utm_source=x&a=1#top'), expected);
  assert.equal(canonicalizeUrl('https://dawn.com/news/1?a=1&b=2&fbclid=z'), expected);
  assert.notEqual(
    canonicalizeUrl('https://dawn.com/news?id=1'),
    canonicalizeUrl('https://dawn.com/news?id=2'),
  );
});

test('only http and https links without logins are safe', () => {
  assert.equal(safeUrl('https://example.com/a'), 'https://example.com/a');
  for (const bad of [
    'javascript:alert(1)',
    'data:text/html,x',
    'ftp://a.b/c',
    '/relative',
    '',
    null,
    'https://u:p@a.b/',
  ]) {
    assert.equal(safeUrl(bad), null, String(bad));
    assert.equal(canonicalizeUrl(bad), null, String(bad));
  }
});

test('HTML becomes plain text, including double-escaped HTML', () => {
  assert.equal(
    htmlToText('<p>Rain &amp; wind<br>today</p><script>bad()</script>'),
    'Rain & wind today',
  );
  assert.equal(htmlToText('&lt;p&gt;Prices &amp;pound;5&lt;/p&gt;'), 'Prices £5');
  assert.equal(htmlToText('5 < 6 and 7 > 3'), '5 < 6 and 7 > 3');
  assert.equal(htmlToText(undefined), '');
});

test('entities decode safely', () => {
  assert.equal(decodeEntities('&#1662;&#x6A9;'), 'پک');
  assert.equal(decodeEntities('&#0;&#xD800;&#99999999;'), '');
  assert.equal(decodeEntities('&unknown;'), '&unknown;');
});

test('truncate respects the limit and never splits a character', () => {
  assert.equal(truncate('short', 10), 'short');
  assert.ok(Array.from(truncate('پاکستان میں بارش '.repeat(60), 500)).length <= 500);
  assert.equal(truncate('😀😀😀😀', 3), '😀😀…');
});

test('dates: valid kept, missing, broken or future become now', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  assert.equal(
    parseFeedDate('Mon, 28 Dec 2026 15:00:00 +0500', now),
    Date.parse('2026-12-28T10:00:00Z'),
  );
  for (const value of [undefined, '', 'not a date', '2027-05-01T00:00:00Z']) {
    assert.equal(parseFeedDate(value, now), now, String(value));
  }
});

test('Urdu titles match across keyboards, vowel marks and joiners', () => {
  assert.equal(normalizeTitle('كراچي ميں بارش'), normalizeTitle('کراچی میں بارش'));
  assert.equal(normalizeTitle('پاکِستان'), normalizeTitle('پاکستان'));
  assert.equal(normalizeTitle('وزیر\u200cاعظم، کا خطاب!'), 'وزیر اعظم کا خطاب');
  assert.equal(normalizeTitle("Pakistan's PM: Visits—China"), 'pakistans pm visits china');
});
