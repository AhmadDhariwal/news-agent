import assert from 'node:assert/strict';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { after, before, test } from 'node:test';
import { agencyOf } from '../../../src/feeds/agency.js';
import {
  createDownload,
  isOwnAddress,
  isPublicAddress,
  readArticles,
} from '../../../src/feeds/article-reader.js';
import { extractArticle, pageBarrier } from '../../../src/feeds/article-text.js';

const long = (word) =>
  `${word} sentence about the council meeting and its new water plan. `.repeat(30);
const page = (text, head = '') =>
  `<html><head>${head}</head><body><nav><p>Menu text that is long enough to look like a paragraph</p></nav><p>${text}</p></body></html>`;

test('agency credits are recognised, and mentions of an agency are not', () => {
  for (const [author, text, name] of [
    ['none@none.com (Reuters)', '', 'Reuters'],
    ['none@none.com (Web Desk, Reuters)', '', 'Reuters'],
    ['AFP', '', 'AFP'],
    ['APP', '', 'APP'],
    ['', 'LONDON (Reuters) - Oil rose on Monday.', 'Reuters'],
    ['', 'Rescue teams arrived. — AFP', 'AFP'],
    ['', 'He spoke. (With inputs from PTI)', 'PTI'],
    ['', 'اسلام آباد (اے ایف پی) اجلاس ہوا۔', 'AFP'],
    ['', 'لندن (رائٹرز) تیل مہنگا ہوا۔', 'Reuters'],
    ['Web Desk/Agencies', '', 'agencies'],
    ['By Associated Press', '', 'AP'],
  ])
    assert.equal(agencyOf({ author, text }), name, `${author} ${text}`);
  for (const [author, text] of [
    ['Web Desk', 'The minister told Reuters that talks continue.'],
    ['Staff', 'A document seen by Reuters shows the plan.'],
    ['Ali Khan', 'The new app is free. Download the APP today.'],
    ['', 'Images were shared with AFP by the family.'],
    [null, null],
  ])
    assert.equal(agencyOf({ author, text }), null, `${author} ${text}`);
});

test('private, local and reserved network addresses are refused', () => {
  for (const address of [
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '::1',
    '::',
    'fe80::1',
    'fc00::1',
    'fd12::1',
    '::ffff:10.0.0.1',
    '::ffff:127.0.0.1',
    '64:ff9b::a00:1',
    '2002:a00:1::',
    '2001:db8::1',
    'text',
    '999.1.1.1',
  ]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  for (const address of [
    '8.8.8.8',
    '172.32.0.1',
    '104.18.1.1',
    '2606:4700::1111',
    '::ffff:8.8.8.8',
  ])
    assert.equal(isPublicAddress(address), true, address);
});

test("only web addresses on the publisher's own domain are allowed", () => {
  for (const url of ['https://aaj.tv/a', 'http://english.aaj.tv/a?b=1'])
    assert.equal(isOwnAddress(url, 'aaj.tv'), true, url);
  for (const url of [
    'https://notaaj.tv/a',
    'https://aaj.tv.evil.example/',
    'ftp://aaj.tv/a',
    'file:///etc/passwd',
    'https://aaj.tv:8080/',
    'https://user:pw@aaj.tv/',
    'https://127.0.0.1/',
    '',
    'x',
  ]) {
    assert.equal(isOwnAddress(url, 'aaj.tv'), false, url);
  }
  assert.equal(isOwnAddress('https://aaj.tv/a', ''), false);
});

test('the main text is found, without menus, adverts, related links and comments', () => {
  const html = `<html><body><nav><p>Home and world and sport and business pages</p></nav><div><p>${long('First')}</p><p><a href="/x">Also read: another story that is only a link</a></p>
    <p>Second paragraph with <a href="/b">a link</a> inside a normal sentence of text.</p><p>Read more: the ten best phones of the whole year</p></div>
    <aside><p>Advert text that is long enough to be a paragraph</p></aside>${'<div>filler text</div>'.repeat(60)}<p>Comment by a reader that is quite long indeed</p><footer><p>Copyright notice of the publisher</p></footer></body></html>`;
  const { text } = extractArticle(html);
  assert.ok(
    text.includes('First sentence') && text.includes('Second paragraph with a link inside'),
  );
  assert.doesNotMatch(text, /Home and world|Also read|Read more|Advert|Comment by|Copyright|</);
  const structured = extractArticle(
    page(
      'short',
      `<script type="application/ld+json">{"@graph":[{"@type":"NewsArticle","articleBody":"${long('Structured')}","author":{"name":"Reuters"}}]}</script>`,
    ),
  );
  assert.ok(structured.text.startsWith('Structured'));
  assert.equal(structured.author, 'Reuters');
  assert.equal(extractArticle('<html><p>Too short to be an article page.</p></html>'), null);
});

test('bot checks and paywalls are recognised', () => {
  assert.equal(pageBarrier('<title>Just a moment...</title>'), 'bot check');
  assert.equal(pageBarrier('<p>Subscribe to continue reading this story</p>'), 'paywall');
  assert.equal(pageBarrier('<script>{"isAccessibleForFree": false}</script>'), 'paywall');
  assert.equal(pageBarrier(page(long('Normal'))), null);
});

// The rest uses a real local web server. Two test-only rules allow this computer's address.
let server;
let base;
let log = [];
let active = 0;
let most = 0;
const answers = {};
before(async () => {
  server = http.createServer(async (request, response) => {
    log.push({ path: request.url, agent: request.headers['user-agent'] });
    active += 1;
    most = Math.max(most, active);
    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });
    active -= 1;
    const answer = answers[request.url] ?? { status: 404, body: '' };
    if (answer.hang) return;
    response.writeHead(answer.status ?? 200, answer.headers ?? {}).end(answer.body ?? '');
  });
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.closeAllConnections();
  server.close();
});
const local = (over = {}) =>
  createDownload({
    http,
    https,
    dns,
    isAllowedAddress: () => true,
    isAllowedUrl: (url) => url.startsWith(base),
    timeoutMs: 300,
    ...over,
  });
const reset = (next) => {
  log = [];
  most = 0;
  for (const key of Object.keys(answers)) delete answers[key];
  Object.assign(answers, next);
};

test('downloads use the honest name, follow own redirects, and refuse foreign ones, large files and slow servers', async () => {
  reset({
    '/a': { status: 302, headers: { location: '/b' } },
    '/b': { body: 'hello' },
    '/out': { status: 301, headers: { location: 'https://other.example/' } },
    '/loop': { status: 302, headers: { location: '/loop' } },
    '/big': { body: 'x'.repeat(5000) },
    '/slow': { hang: true },
  });
  assert.equal((await local()(`${base}/a`, 's')).text, 'hello');
  assert.ok(log.every(({ agent }) => agent === 'news-agent/1.0 (personal RSS reader)'));
  await assert.rejects(local()(`${base}/out`, 's'), /outside the publisher/);
  await assert.rejects(local()(`${base}/loop`, 's'), /too many redirects/);
  await assert.rejects(local({ maxBytes: 1000 })(`${base}/big`, 's'), /size limit/);
  await assert.rejects(local()(`${base}/slow`, 's'), /timeout/);
});

test('a public name that leads to a private address is refused', async () => {
  const fake = {
    lookup: (host, options, callback) =>
      callback(null, [
        { address: '93.184.216.34', family: 4 },
        { address: '10.0.0.5', family: 4 },
      ]),
  };
  await assert.rejects(
    createDownload({ http, https, dns: fake })('http://news.example/', 'news.example'),
    /private network/,
  );
});

const job = (id, over = {}) => ({
  article_id: id,
  url: `http://pub.example/${id}`,
  site: 'pub.example',
  feed_url: 'http://pub.example/feed',
  ai_mode: 'full',
  fetch_article: true,
  is_selected: true,
  snippet: 'Short summary.',
  agency: null,
  ...over,
});
const item = (id, text, author = '') =>
  `<item><title>T</title><link>http://pub.example/${id}</link><author>${author}</author><description>Short summary.</description><content:encoded><![CDATA[${text}]]></content:encoded></item>`;
/** A publisher made of plain answers, by path. */
function publisher(paths) {
  const seen = [];
  const download = async (url) => {
    const { pathname } = new URL(url);
    seen.push(pathname);
    const answer = typeof paths[pathname] === 'function' ? paths[pathname]() : paths[pathname];
    if (answer instanceof Error) throw answer;
    return { url, status: 404, text: '', ...answer };
  };
  return {
    seen,
    read: (jobs, over = {}) =>
      readArticles(jobs, {
        download,
        deadlineMs: Date.now() + 60000,
        sleep: async () => {},
        ...over,
      }),
  };
}

test('the feed comes first, the page only when the feed text is short and the story was selected', async () => {
  const pub = publisher({
    '/feed': {
      status: 200,
      text: `<rss>${item(1, long('Feed'))}${item(2, 'Short.')}${item(3, 'Short.')}${item(4, 'Short.')}</rss>`,
    },
    '/2': { status: 200, text: page(long('Page')) },
    '/3': { status: 200, text: page(long('Page')) },
    '/4': { status: 200, text: page(long('Page')) },
  });
  const result = await pub.read([
    job(1),
    job(2),
    job(3, { is_selected: false }),
    job(4, { fetch_article: false }),
    job(5, { ai_mode: 'headline_only' }),
  ]);
  assert.deepEqual(
    result.map((r) => r.text_source),
    ['feed_full', 'page', 'feed_summary', 'feed_summary', 'feed_summary'],
  );
  assert.ok(result[0].text.startsWith('Feed') && result[1].text.startsWith('Page'));
  assert.deepEqual(pub.seen, ['/robots.txt', '/feed', '/2']);
  assert.ok((await pub.read([job(1)], { maxChars: 500 }))[0].text.length <= 500);
});

test('agency articles keep only the short summary, also when the credit is found later', async () => {
  const pub = publisher({
    '/feed': {
      status: 200,
      text: `<rss>${item(1, long('Feed'), 'none@none.com (Reuters)')}${item(2, 'Short.')}</rss>`,
    },
    '/2': { status: 200, text: page(`${long('Page')} — AFP`) },
  });
  const result = await pub.read([job(9, { agency: 'AP' }), job(1), job(2)]);
  assert.deepEqual(
    result.map((r) => [r.text, r.text_source, r.agency]),
    [
      ['Short summary.', 'feed_summary', 'AP'],
      ['Short summary.', 'feed_summary', 'Reuters'],
      ['Short summary.', 'feed_summary', 'AFP'],
    ],
  );
  assert.ok(!pub.seen.includes('/9') && !pub.seen.includes('/1'));
});

test('a block stops all requests to that publisher, and the summary is used', async () => {
  for (const blocked of [
    { status: 401 },
    { status: 403 },
    { status: 429 },
    { status: 200, text: '<title>Just a moment...</title>' },
    { status: 200, text: 'Log in to continue reading' },
  ]) {
    const pub = publisher({ '/1': blocked, '/2': { status: 200, text: page(long('Page')) } });
    const result = await pub.read([job(1), job(2)]);
    assert.deepEqual(
      result.map((r) => r.text_source),
      ['feed_summary', 'feed_summary'],
      JSON.stringify(blocked),
    );
    assert.equal(pub.seen.filter((path) => path === '/1').length, 1);
    assert.ok(!pub.seen.includes('/2'));
    assert.ok(result[1].note);
  }
});

test('robots.txt decides about the exact address, and a missing answer means no', async () => {
  const pages = {
    '/1': { status: 200, text: page(long('Page')) },
    '/2': { status: 200, text: page(long('Page')) },
  };
  const rules = publisher({
    ...pages,
    '/robots.txt': { status: 200, text: 'User-agent: *\nDisallow: /1' },
  });
  assert.deepEqual(
    (await rules.read([job(1), job(2)])).map((r) => r.text_source),
    ['feed_summary', 'page'],
  );
  assert.ok(!rules.seen.includes('/1'));
  const noAi = publisher({
    ...pages,
    '/robots.txt': { status: 200, text: 'User-agent: Google-Extended\nDisallow: /' },
  });
  assert.equal((await noAi.read([job(1)]))[0].text_source, 'feed_summary');
  const broken = publisher({ ...pages, '/robots.txt': new Error('timeout') });
  assert.equal((await broken.read([job(1)]))[0].text_source, 'feed_summary');
  assert.deepEqual(broken.seen, ['/robots.txt', '/robots.txt']);
});

test('one retry after an error, no request after the deadline, and one request at a time per publisher with a pause', async () => {
  let tries = 0;
  const pub = publisher({
    '/1': () => {
      tries += 1;
      return tries === 1 ? new Error('timeout') : { status: 200, text: page(long('Page')) };
    },
  });
  assert.equal((await pub.read([job(1)]))[0].text_source, 'page');
  assert.equal(tries, 2);
  const late = publisher({});
  assert.equal(
    (await late.read([job(1)], { deadlineMs: Date.now() + 1000 }))[0].note,
    'no time left',
  );
  assert.deepEqual(late.seen, []);

  reset({
    '/robots.txt': { status: 404 },
    '/p1': { body: page(long('Page')) },
    '/p2': { body: page(long('Page')) },
  });
  const pauses = [];
  await readArticles(
    [1, 2].map((id) =>
      job(id, { url: `http://pub.example/p${id}`, feed_url: 'http://feeds.example/x' }),
    ),
    {
      download: (url, site) =>
        local({ timeoutMs: 10000 })(url.replace('http://pub.example', base), site),
      deadlineMs: Date.now() + 60000,
      pauseMs: 700,
      sleep: async (ms) => {
        pauses.push(ms);
      },
    },
  );
  assert.equal(most, 1);
  assert.deepEqual(pauses, [700, 700]);
});

test('texts of other stories and of the author below an article are not part of it', () => {
  const article =
    '<h1>Title</h1>' +
    ['First', 'Second', 'Third']
      .map(
        (word) => `<p>${word} paragraph of the real article with enough words to count here.</p>`,
      )
      .join('<img src="photo.jpg">') +
    '<h2>A subtitle</h2><p>Last paragraph of the real article with enough words to count.</p>';
  const others = {
    techjuice:
      '<div class="author-card__bio"><p>OTHER experienced content writer who likes readers a lot.</p></div><div class="related-post__text"><p>OTHER colleges must upload photos of all classrooms today.</p></div>',
    jang: '<div><img src="a.jpg" class="x"></div><h2>Another story</h2><p>OTHER adviser said that there is no second option for them.</p>'.repeat(
      8,
    ),
    express:
      '<a href="/story/2"><img src="b.webp"></a><p>OTHER black ice warning was issued for the hill station.</p>'.repeat(
        8,
      ),
  };
  for (const [name, html] of Object.entries(others)) {
    const { text } = extractArticle(`<html><body>${article}${html}</body></html>`);
    assert.ok(text.includes('First') && text.includes('Last') && !text.includes('OTHER'), name);
  }
});
