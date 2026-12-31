import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanFeed, feedTexts, parseFeed } from '../../../src/feeds/feed.js';

const NOW = Date.parse('2026-12-29T10:00:00Z');
const options = { nowMs: NOW, maxAgeHours: 48 };
const rss = (item) =>
  `<rss><channel><title>Feed</title><link>https://x.example</link><item>${item}</item></channel></rss>`;

test('RSS items give title, link, text, image and date', () => {
  const [row] = cleanFeed(
    rss(`<title><![CDATA[Rates &amp; prices]]></title><link>https://x.example/a/?utm_source=rss</link>
    <description><![CDATA[<img src="https://x.example/p.jpg"/>]]> <![CDATA[<p>First <b>line</b>.</p>]]></description>
    <pubDate>Tue, 29 Dec 2026 14:00:00 +0500</pubDate>`),
    { language: 'en' },
    options,
  );
  assert.deepEqual(row, {
    original_url: 'https://x.example/a/?utm_source=rss',
    canonical_url: 'https://x.example/a',
    title: 'Rates & prices',
    title_norm: 'rates prices',
    snippet: 'First line .',
    agency: null,
    language: 'en',
    image_url: 'https://x.example/p.jpg',
    published_at: '2026-12-29T09:00:00.000Z',
  });
});

test('Atom and RDF feeds work', () => {
  const [atom] = parseFeed(
    `<feed><entry><title>A</title><link rel="self" href="https://x.example/self"/><link rel="alternate" href="https://x.example/a?b=1&amp;c=2"/><summary type="html">S</summary><updated>2026-12-29T01:00:00Z</updated></entry></feed>`,
  );
  assert.equal(atom.url, 'https://x.example/a?b=1&c=2');
  assert.equal(atom.text, 'S');
  const [rdf] = parseFeed(
    `<rdf:RDF><item rdf:about="u"><title>B</title><link>https://x.example/b</link><dc:date>2026-12-29T01:00:00Z</dc:date></item></rdf:RDF>`,
  );
  assert.equal(rdf.date, '2026-12-29T01:00:00Z');
});

test('images come from media tags, and only web addresses are kept', () => {
  const image = (tag) =>
    cleanFeed(
      rss(`<title>T</title><link>https://x.example/a</link>${tag}`),
      { language: 'en' },
      options,
    )[0].image_url;
  assert.equal(
    image('<media:thumbnail url="https://x.example/i.png"/>'),
    'https://x.example/i.png',
  );
  assert.equal(image('<enclosure url="https://x.example/sound.mp3" type="audio/mpeg"/>'), null);
  assert.equal(image('<media:content medium="image" url="javascript:alert(1)"/>'), null);
});

test('old, repeated and unsafe items are left out, and long text is cut at 500 characters', () => {
  const item = (link, date, text = 'x') =>
    `<item><title>T</title><link>${link}</link><description>${text}</description><pubDate>${date}</pubDate></item>`;
  const fresh = 'Tue, 29 Dec 2026 08:00:00 GMT';
  const rows = cleanFeed(
    `<rss>${item('https://x.example/1', fresh, 'word '.repeat(400))}${item('https://www.x.example/1/', fresh)}${item('https://x.example/2', 'Sat, 26 Dec 2026 08:00:00 GMT')}${item('javascript:alert(1)', fresh)}</rss>`,
    { language: 'en' },
    options,
  );
  assert.equal(rows.length, 1);
  assert.ok(Array.from(rows[0].snippet).length <= 500);
});

test('the WordPress footer is removed, and a page that is no feed is an error', () => {
  const [row] = cleanFeed(
    rss(
      '<title>T</title><link>https://x.example/a</link><description>Real text. The post T appeared first on Example.</description>',
    ),
    { language: 'en' },
    options,
  );
  assert.equal(row.snippet, 'Real text.');
  assert.throws(
    () => cleanFeed('<html>Log in</html>', { language: 'en' }, options),
    /No news items/,
  );
});

test('the longest field is used for AI sources, the own summary for restricted ones and agency reports', () => {
  const full = 'Long article text. '.repeat(40).trim();
  const xml = (author) =>
    rss(
      `<title>T</title><link>https://x.example/a</link><dc:creator>${author}</dc:creator><description>Short.</description><content:encoded><![CDATA[<p>${full}</p>]]></content:encoded>`,
    );
  const snippet = (author, ai_mode) =>
    cleanFeed(xml(author), { language: 'en', ai_mode }, options)[0];
  assert.ok(snippet('Staff', 'full').snippet.startsWith('Long article text.'));
  assert.ok(Array.from(snippet('Staff', 'full').snippet).length <= 500);
  assert.equal(snippet('Staff', 'headline_only').snippet, 'Short.');
  assert.deepEqual(
    [snippet('Web Desk, Reuters', 'full').snippet, snippet('Web Desk, Reuters', 'full').agency],
    ['Short.', 'Reuters'],
  );
  assert.equal(feedTexts(xml('Staff')).get('https://x.example/a').text, full);
});
