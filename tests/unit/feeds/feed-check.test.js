import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  candidateTable,
  checkSourcesReport,
  selectRenderCandidates,
} from '../../../scripts/lib/feed-check.js';
import { isAllowed, parseRobots } from '../../../src/feeds/robots.js';

const robots = parseRobots(`User-agent: *
Disallow: /private
Disallow: /*.xml$
Allow: /feeds/news.xml

User-agent: GPTBot
User-agent: Google-Extended
Disallow: /   # no AI training`);

test('robots rules: longest match wins and groups are kept apart', () => {
  assert.equal(isAllowed(robots, 'news-agent', '/feeds/home'), true);
  assert.equal(isAllowed(robots, 'news-agent', '/private/a'), false);
  assert.equal(isAllowed(robots, 'news-agent', '/other.xml'), false);
  assert.equal(isAllowed(robots, 'news-agent', '/other.xml?x=1'), true);
  assert.equal(isAllowed(robots, 'news-agent', '/feeds/news.xml'), true);
  assert.equal(isAllowed(robots, 'google-extended', '/feeds/home'), false);
});

test('an empty robots file or an empty rule allows everything', () => {
  assert.equal(isAllowed(parseRobots(''), 'news-agent', '/a'), true);
  assert.equal(isAllowed(parseRobots('User-agent: *\nDisallow:'), 'news-agent', '/a'), true);
});

test('the source list is consistent, groups publishers, restricts summaries by terms and keeps Render candidates off', async () => {
  const read = async (name) =>
    JSON.parse(await readFile(new URL(`../../../config/${name}.json`, import.meta.url), 'utf8'));
  const sources = await read('sources');
  const byId = new Map(sources.map((s) => [s.id, s]));
  const categories = new Set((await read('categories')).map((c) => c.id));
  assert.equal(new Set(sources.map((s) => s.id)).size, sources.length);
  assert.equal(new Set(sources.map((s) => s.feed_url)).size, sources.length);
  for (const source of sources) {
    assert.ok(categories.has(source.category_hint), source.id);
    assert.ok(['full', 'headline_only', 'disabled'].includes(source.ai_mode), source.id);
    assert.ok(!(source.enabled && source.ai_mode === 'disabled'), source.id);
  }
  for (const id of ['bbc-world', 'bbc-urdu', 'the-hindu', 'dawn', 'npr']) {
    assert.equal(byId.get(id).ai_mode, 'headline_only', id);
  }

  // Publisher grouping (Item 5)
  for (const group of [
    ['geo', 'geo-business', 'geo-sport', 'geo-entertainment', 'jang'],
    ['aaj-urdu', 'aaj-english'],
    ['dawn', 'dawn-images'],
    ['bbc-world', 'bbc-urdu'],
  ]) {
    const publishers = new Set(group.map((id) => byId.get(id).publisher));
    assert.equal(publishers.size, 1, group.join(', '));
    assert.ok(![...publishers][0] === false, group.join(', '));
  }

  // RSS summary permission (Item 6)
  for (const id of ['bbc-world', 'bbc-urdu', 'dw'])
    assert.equal(byId.get(id).show_summary, true, id);
  for (const id of [
    'dawn',
    'dawn-images',
    'brecorder',
    'tribune',
    'the-national',
    'saudi-gazette',
    'npr',
    'ndtv',
    'ars-technica',
  ]) {
    assert.equal(byId.get(id).show_summary, false, id);
  }

  // Render one-time feed check candidates stay off until verified (Item 8 + Render 403 sources)
  const candidates = selectRenderCandidates(sources);
  for (const id of [
    'dawn',
    'dawn-images',
    'independent-urdu',
    'al-jazeera',
    'the-hindu',
    'indian-express',
    'hindustan-times',
    'times-of-india',
    'mint',
  ]) {
    assert.ok(
      candidates.some((c) => c.id === id),
      id,
    );
  }
  for (const id of ['dawn', 'dawn-images', 'independent-urdu']) {
    assert.equal(byId.get(id).enabled, false, id);
    assert.equal(byId.get(id).render_check, true, id);
  }
  for (const id of [
    'fox-news-world',
    'fox-news-latest',
    'jang',
    'techjuice',
    'express-urdu',
    'daily-ausaf',
    'kremlin',
    'ukrinform',
    'cgtn',
  ])
    assert.ok(
      candidates.some((c) => c.id === id),
      id,
    );

  // Turned on by the owner after the Render check of 31 December 2026.
  const withAi = [
    'geo-world',
    'jang-world',
    'jang-business',
    'jang-sport',
    'jang-entertainment',
    'aaj-english-world',
    'aaj-english-technology',
    'aaj-english-sport',
    'aaj-urdu-world',
    'aaj-urdu-technology',
    'aaj-urdu-business',
    'express-urdu-world',
    'express-urdu-business',
    'express-urdu-sport',
  ];
  const headlinesOnly = ['the-nation', 'propakistani', 'dw-urdu', 'allafrica'];
  for (const id of [...withAi, ...headlinesOnly]) {
    assert.equal(byId.get(id).enabled, true, id);
    assert.equal(byId.get(id).render_check, undefined, id);
  }
  for (const id of withAi) assert.equal(byId.get(id).ai_mode, 'full', id);
  for (const id of headlinesOnly) {
    assert.equal(byId.get(id).ai_mode, 'headline_only', id);
    assert.equal(byId.get(id).fetch_article, undefined, id);
  }
  // Only DW Urdu shows its own summary: the same publisher and terms as DW.
  assert.deepEqual(
    headlinesOnly.filter((id) => byId.get(id).show_summary),
    ['dw-urdu'],
  );
  // The same groups as their older feeds.
  for (const [id, publisher] of [
    ['geo-world', 'geo-jang'],
    ['jang-world', 'geo-jang'],
    ['aaj-urdu-world', 'aaj'],
    ['aaj-english-world', 'aaj'],
    ['express-urdu-world', 'express-group'],
    ['dw-urdu', 'dw'],
    ['the-nation', 'nawaiwaqt'],
  ])
    assert.equal(byId.get(id).publisher, publisher, id);
  // Everything else that was waiting stays off.
  assert.equal(sources.filter((s) => s.enabled).length, 41);
  for (const id of ['express-urdu-science', 'daily-ausaf', 'we-news-urdu', 'al-jazeera', 'kremlin'])
    assert.equal(byId.get(id).enabled, false, id);
  for (const id of ['al-jazeera', 'fox-news-world', 'fox-news-latest'])
    assert.equal(byId.get(id).ai_mode, 'headline_only', id);
  assert.ok(candidates.filter((c) => c.region === 'india').length >= 5);
  for (const candidate of candidates.filter((c) => c.render_check)) {
    assert.ok(candidate.terms && candidate.country, candidate.id);
    assert.equal(candidate.enabled, false, candidate.id);
    if (candidate.ai_mode === 'headline_only')
      assert.equal(candidate.show_summary, false, candidate.id);
  }
});

test('the Render candidate feed check reports robots, Google-Extended, feed freshness and summary size without enabling sources', async () => {
  const nowMs = Date.parse('2026-12-29T10:00:00Z');
  const rss = `<?xml version="1.0"?><rss version="2.0"><channel><item><title>Delhi budget talks</title><link>https://news.example/1</link><description>Finance officials met today.</description><pubDate>${new Date(nowMs - 3600000).toUTCString()}</pubDate></item></channel></rss>`;
  const mockFetch = async (url) => {
    if (url === 'https://ok.example/robots.txt')
      return { status: 200, text: 'User-agent: Google-Extended\nDisallow: /' };
    if (url === 'https://ok.example/rss.xml') return { status: 200, text: rss };
    throw Object.assign(new Error('reset'), { code: 'ECONNRESET' });
  };
  const candidates = [
    {
      id: 'the-hindu',
      feed_url: 'https://ok.example/rss.xml',
      ai_mode: 'headline_only',
      enabled: false,
      render_check: true,
    },
    {
      id: 'al-jazeera',
      feed_url: 'https://blocked.example/rss.xml',
      ai_mode: 'headline_only',
      enabled: false,
      render_check: true,
    },
  ];
  const { results, lines } = await checkSourcesReport(candidates, nowMs, { fetchUrl: mockFetch });
  assert.equal(results[0].ok, true);
  assert.equal(results[0].aiAllowed, false);
  assert.match(
    lines[0],
    /OK\s+off headline_only\s+the-hindu.*Google-Extended blocked.*summary 28 chars/,
  );
  assert.equal(results[1].ok, false);
  assert.match(lines[1], /FAIL off headline_only\s+al-jazeera.*ECONNRESET/);
  assert.equal(candidates[0].enabled, false);
});

test('config/poems.json contains verified public-domain Ghalib and Iqbal poems with Wikisource links', async () => {
  const poems = JSON.parse(
    await readFile(new URL('../../../config/poems.json', import.meta.url), 'utf8'),
  );
  const iqbal = poems.filter((p) => p.poet.includes('اقبال'));
  const ghalib = poems.filter((p) => p.poet.includes('غالب'));
  assert.ok(ghalib.length >= 30, `Ghalib count: ${ghalib.length}`);
  assert.ok(iqbal.length >= 20, `Iqbal count: ${iqbal.length}`);
  assert.equal(new Set(poems.map((p) => p.body)).size, poems.length);
  for (const poem of iqbal) {
    assert.equal(poem.language, 'ur');
    assert.match(poem.source_url, /^https:\/\/ur\.wikisource\.org\/w\/index\.php\?oldid=\d+$/);
    assert.ok(poem.title && poem.body.split('\n').length >= 2);
    assert.doesNotMatch(poem.body, /[<>{}\[\]|]/);
  }
});

test('the check opens one page only where pages are allowed, and prints a table without any text of the article', async () => {
  const nowMs = Date.now();
  const rss = `<rss><channel><item><title>T</title><link>https://ok.example/1</link><description>x</description><pubDate>${new Date(nowMs).toUTCString()}</pubDate></item></channel></rss>`;
  const opened = [];
  const downloadPage = async (url) => {
    opened.push(url);
    return url.endsWith('robots.txt')
      ? { status: 404, url, text: '' }
      : {
          status: 200,
          url,
          text: `<article>${'<p>PRIVATE sentence of the publisher about the news.</p>'.repeat(20)}</article>`,
        };
  };
  const source = {
    name: 'A',
    language: 'en',
    country: 'Pakistan',
    category_hint: 'pakistan',
    feed_url: 'https://ok.example/rss',
    site: 'ok.example',
    ai_mode: 'full',
    terms: 'no rule',
    enabled: false,
    id: 'a',
  };
  const { results } = await checkSourcesReport(
    [
      { ...source, fetch_article: true },
      { ...source, id: 'b', name: 'B' },
    ],
    nowMs,
    {
      withPages: true,
      downloadPage,
      fetchUrl: async (url) =>
        url.endsWith('robots.txt') ? { status: 404, text: '' } : { status: 200, text: rss },
    },
  );
  assert.deepEqual(opened, ['https://ok.example/robots.txt', 'https://ok.example/1']);
  const table = candidateTable(results).join('\n');
  assert.match(
    table,
    /A \| en \| Pakistan \| pakistan \| ok \| 1 \| page \d+ chars \| no rule \| full/,
  );
  assert.ok(!table.includes('PRIVATE'));
});
