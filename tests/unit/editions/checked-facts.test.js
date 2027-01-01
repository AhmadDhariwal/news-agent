// The rules of January 1, second part: few explained stories, operations in two places, claims of a
// government, the day of an event, old prices, repeated headlines and the main story of a subject.
// Texts are invented. Some titles are real, because the code missed them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { storyRequests, writingRequest } from '../../../src/ai/ai-request.js';
import { hidesGovernmentClaim, isPartyStatement } from '../../../src/ai/government-claims.js';
import { higherDeaths, oldDeaths } from '../../../src/ai/writing-deaths.js';
import { validateWriting } from '../../../src/ai/writing-validation.js';
import { buildEdition, chooseHeadlines } from '../../../src/editions/build-edition.js';
import { sortedStories } from '../../../src/editions/candidates.js';
import { planEdition } from '../../../src/editions/edition-plan.js';
import { planJoins } from '../../../src/editions/joins.js';
import { lastValidDay } from '../../../src/editions/prices.js';
import { isPrivateSuicide } from '../../../src/editions/rank.js';
import { chooseStoriesToWrite, originalVersions } from '../../../src/editions/texts.js';
import { readArticles } from '../../../src/feeds/article-reader.js';
import { cleanFeed } from '../../../src/feeds/feed.js';
import { findCoveredHeadlines } from '../../../src/matching/match.js';
import { mayBeSameEvent } from '../../../src/matching/same-story.js';
import { cleanScript } from '../../../src/text/check-text.js';
import { daysInReports, withoutUncertainDays } from '../../../src/text/dates.js';

const NOW = Date.parse('2026-12-31T23:12:00Z'); // 1 January, 04:12 in Pakistan
const HOUR = 3600000;
const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
const settings = JSON.parse(read('config/settings.json'));
const prompt = read('prompts/editor.md');

const article = (id, over = {}) => ({
  id,
  source_id: `s${id}`,
  source_name: `S${id}`,
  publisher: `p${id}`,
  is_major: true,
  ai_mode: 'full',
  language: 'en',
  title: `Report ${id}`,
  snippet: `Something happened in town ${id}.`,
  url: `https://x.example/${id}`,
  published_ms: NOW - 2 * HOUR,
  ...over,
});
const SECTIONS = ['pakistan', 'world', 'business', 'technology', 'sport', 'entertainment'];
const finished = (story_id, over = {}) => ({
  story_id,
  version_id: story_id,
  category: SECTIONS[story_id % 6],
  importance: 4 + (story_id % 5),
  is_ai: true,
  published_ms: NOW - HOUR,
  country: null,
  world_region: null,
  topic: ['national', 'economy', 'security', 'courts'][story_id % 4],
  coverage: [{ source_id: `s${story_id}`, name: `S${story_id}`, is_major: true }],
  sources: [{ name: `S${story_id}`, url: `https://x.example/${story_id}` }],
  content_en: { headline: `Story ${story_id}`, what_happened: `Fact ${story_id} was given.` },
  content_ur: null,
  ...over,
});
const many = (count, from, over) =>
  Array.from({ length: count }, (_, i) => finished(from + i, over));
const plan = (stories, nowMs = NOW) => planEdition(stories, { settings, nowMs, slot: '10:00' });
const idsOf = (stories) => stories.map((story) => story.story_id);

test('1. few explained stories: original texts fill the email up to 15, the most important first', () => {
  for (const [explained, total, original] of [
    [0, 15, 15],
    [5, 15, 10],
    [10, 15, 5],
    [25, null, 3],
  ]) {
    const plain = many(40, 1000, { is_ai: false });
    const empty = finished(2000, {
      is_ai: false,
      importance: 10,
      content_en: { headline: 'Only a headline', what_happened: '' },
    });
    const { chosen } = plan([...many(explained, 1), ...plain, empty]);
    const shown = chosen.filter((story) => !story.is_ai);
    if (total === null) assert.ok(chosen.length > 20 && shown.length <= original);
    else
      assert.deepEqual([chosen.length, shown.length], [total, original], `${explained} explained`);
    assert.ok(shown.every((story) => story.content_en.what_happened));
    assert.ok(!chosen.includes(empty));
    if (explained === 0) {
      const others = plain.filter((story) => !shown.includes(story));
      const lowest = Math.min(...shown.map((story) => story.importance));
      assert.ok(others.filter((story) => story.importance > lowest).length <= 0, 'most important');
    }
  }
  assert.deepEqual([settings.max_without_ai, settings.min_stories], [3, 15]);
});

const NOSHKI = '23 militants killed, 18 soldiers martyred in Noshki operations';
const NOSHKI_UR =
  'نوشکی میں سیکیورٹی فورسز کی کارروائیوں میں 23 دہشت گرد ہلاک، پاک فوج کے 18 جوان شہید';
const KP = 'Five soldiers martyred, 22 militants killed in KP operations';
const KP_UR = 'خیبرپختونخوا میں سیکیورٹی فورسز کی کارروائیاں، 22 دہشت گرد ہلاک، 5 جوان شہید';
const BOTH =
  '23 security personnel martyred, 45 terrorists killed in KP, Balochistan operations: ISPR';

test('2. operations in different places are never one story', () => {
  assert.equal(mayBeSameEvent(NOSHKI, KP), false);
  assert.equal(mayBeSameEvent(NOSHKI, KP_UR), false);
  assert.equal(mayBeSameEvent(NOSHKI, BOTH), false, 'the total of two provinces');
  assert.equal(mayBeSameEvent(NOSHKI, NOSHKI_UR), true);
  assert.equal(mayBeSameEvent(KP, KP_UR), true);

  const titles = [NOSHKI, KP, NOSHKI_UR, KP_UR, BOTH];
  const candidates = titles.map((title, i) => ({
    ...article(i + 1, { title, snippet: '' }),
    article_ids: [i + 1],
    full_article_ids: [i + 1],
    linked_story_id: null,
  }));
  const answer = (over) => [
    { article_ids: [1, 2, 3, 4, 5], category: 'pakistan', importance: 7, ...over },
  ];
  const groups = (over, recent) =>
    sortedStories(candidates, answer(over), recent).map((story) => [
      story.article_ids,
      story.existing_story_id,
    ]);
  assert.deepEqual(groups({ status: 'new', existing_story_id: null }), [
    [[1, 3], null],
    [[2, 4], null],
    [[5], null],
  ]);
  assert.deepEqual(
    groups({ status: 'development', existing_story_id: 9 }, [{ id: 9, headline: KP }]),
    [
      [[1, 3], null],
      [[2, 4], 9],
      [[5], null],
    ],
  );
  const waiting = [NOSHKI, KP].map((headline, i) => ({
    story_id: i + 1,
    headline,
    state: 'waiting',
    importance: 7,
    category: 'pakistan',
    published_ms: NOW,
  }));
  assert.deepEqual(planJoins([{ relation: 'same', story_ids: [1, 2] }], waiting).joins, []);
  // Reports that were joined before do not reach Gemini, and finished stories stay apart.
  const [story] = chooseStoriesToWrite({
    waiting: [
      {
        story_id: 1,
        category: 'pakistan',
        importance: 7,
        headline: NOSHKI,
        published_ms: NOW,
        articles: titles.map((title, i) => article(i + 1, { title })),
      },
    ],
    ready: [],
    nowMs: NOW,
    slot: '10:00',
    settings,
  });
  assert.deepEqual(
    story.articles.map(({ id }) => id),
    [1, 3],
  );
});

test('2. a higher number of deaths needs the same event and the same place', () => {
  const content = (headline, what_happened = headline) => ({ headline, what_happened });
  const noshki = [content(NOSHKI), content(NOSHKI_UR)];
  const isprSays = {
    deaths: 23,
    place: { english: 'Noshki', urdu: 'نوشکی' },
    higher_deaths: { number: 45, source: { english: 'ISPR', urdu: 'آئی ایس پی آر' } },
  };
  const report = (source, title, hours = 2, text = '') => ({
    source,
    title,
    text,
    language: 'en',
    published_ms: NOW - hours * HOUR,
  });
  const reports = [report('Aaj', NOSHKI), report('Geo News', BOTH)];
  assert.equal(higherDeaths(isprSays, noshki, { articles: reports }), null);
  const oneCount = [content('23 killed in Noshki operations'), content('نوشکی آپریشن میں 23 ہلاک')];
  assert.equal(higherDeaths(isprSays, oneCount, { articles: reports }), null);

  const avalanche = {
    deaths: 60,
    higher_deaths: null,
    place: { english: 'GG Sheikh, occupied Kashmir', urdu: 'جی جی شیخ، مقبوضہ کشمیر' },
  };
  const kashmir = (number) => [
    content(`About ${number} feared dead in avalanche in occupied Kashmir`),
    content(`مقبوضہ کشمیر میں برفانی تودے سے ${number} افراد کی ہلاکت کا خدشہ`),
  ];
  const snow = [
    report('Geo World', 'Heaviest snowfall in decades kills 25 in IIOJK, say authorities', 30),
    report('Geo World', 'At least 65 dead in avalanche in IIOJK amid worst snowfall in decades', 5),
    report(
      'Aaj News English',
      'Around 60 feared killed in avalanche in occupied Kashmir',
      4,
      'A top official said the village was buried. At least 25 people had already died.',
    ),
  ];
  assert.equal(
    higherDeaths(avalanche, kashmir(60), { articles: snow }).english,
    'Geo World reports 65 deaths.',
  );
  for (const title of [
    'At least 65 dead in bus crash in IIOJK',
    'At least 65 dead in avalanche in Nepal',
    'At least 65 dead this winter',
  ])
    assert.equal(
      higherDeaths(avalanche, kashmir(60), { articles: [report('X', title)] }),
      null,
      title,
    );

  // The headline has the newest reliable number.
  assert.match(
    oldDeaths({ ...avalanche, deaths: 25 }, kashmir(25), snow).reason,
    /newest official number of deaths is 60 \(Aaj News English\), not 25/,
  );
  assert.equal(oldDeaths({ ...avalanche, deaths: 25 }, kashmir(25), snow).isInHeadline, true);
  assert.equal(oldDeaths(avalanche, kashmir(60), snow), null);
  assert.equal(oldDeaths(isprSays, noshki, reports), null);
  // Without an accepted text, the newest report is shown.
  const [original] = originalVersions([
    {
      story_id: 1,
      category: 'world',
      articles: snow.map((item, i) =>
        article(i + 1, {
          title: item.title,
          snippet: `${'Snow fell in the valley. '.repeat(3 - i)}`,
          published_ms: item.published_ms,
        }),
      ),
    },
  ]);
  assert.equal(original.content_en.headline, snow[2].title);
});

test('2. a round-up is never a source of a story', () => {
  const title = 'Crypto News Roundup: Latvia Licenses, AI Security Concerns and Stablecoin Rules';
  const candidates = [title, 'AI security concerns grow as cyber attacks rise'].map((one, i) => ({
    ...article(i + 1, { title: one }),
    article_ids: [i + 1],
    full_article_ids: [i + 1],
    linked_story_id: null,
  }));
  const sorted = sortedStories(candidates, [
    {
      article_ids: [1, 2],
      existing_story_id: null,
      category: 'technology',
      importance: 6,
      status: 'new',
    },
  ]);
  assert.deepEqual(
    sorted.map((story) => story.article_ids),
    [[1], [2]],
  );
  assert.ok(sorted[0].importance < settings.min_importance);
  const [story] = chooseStoriesToWrite({
    waiting: [
      {
        story_id: 1,
        category: 'technology',
        importance: 6,
        headline: 'AI security concerns grow as cyber attacks rise',
        published_ms: NOW,
        articles: [
          article(1, { title }),
          article(2, { title: 'AI security concerns grow as cyber attacks rise' }),
        ],
      },
    ],
    ready: [],
    nowMs: NOW,
    slot: '10:00',
    settings,
  });
  assert.deepEqual(
    story.articles.map(({ id }) => id),
    [2],
  );
  const restricted = {
    id: 5,
    story_id: 1,
    source_id: 'x',
    source_name: 'X',
    title,
    trust_weight: 1,
    published_ms: NOW,
    url: 'https://x.example/5',
  };
  const { chosen } = buildEdition({
    stories: [finished(1)],
    headlines: [restricted],
    nowMs: NOW,
    settings,
  });
  assert.deepEqual(chosen[0].read_also, []);
});

// One answer of Gemini about one story.
const write = (answer, articles, options = { isLastTry: true }) => {
  const requests = storyRequests([{ story_id: 1, previous: null, category: 'world', articles }]);
  return validateWriting(
    JSON.stringify({
      stories: [
        {
          story_ref: 1,
          section: 'world',
          kind: 'event',
          deaths: null,
          claim_by: null,
          claim_about: null,
          place: null,
          names: [],
          ...answer,
        },
      ],
    }),
    requests,
    options,
  );
};
const whiteHouse = (over) =>
  article(1, {
    source_id: 'white-house',
    source_name: 'The White House',
    ownership: 'government',
    ...over,
  });

test('2. two groups of reports in one answer become two stories, and a yearly list is no source', () => {
  const sort = (titles) => {
    const candidates = titles.map(([title, snippet = ''], index) => ({
      ...article(index + 1, { title, snippet }),
      article_ids: [index + 1],
      full_article_ids: [index + 1],
    }));
    const answer = {
      article_ids: candidates.map(({ id }) => id),
      existing_story_id: null,
      category: 'pakistan',
      importance: 6,
      status: 'new',
      country: 'Pakistan',
    };
    return sortedStories(candidates, [answer]).map((story) => [
      story.article_ids,
      story.importance,
    ]);
  };
  // Each report has a partner, so none of them was alone.
  assert.deepEqual(
    sort([
      ['Stampede at Peshawar stadium injures five fans'],
      ['Karachi university syndicate approves new teacher rules'],
      ['Five fans hurt in stampede at Peshawar stadium'],
      ['New teacher rules approved by Karachi university syndicate'],
    ]),
    [
      [[1, 3], 6],
      [[2, 4], 6],
    ],
  );
  // The real titles of 1 January.
  assert.deepEqual(
    sort([
      ["Wedding bells ring for Pakistan's showbiz stars in 2026"],
      ['2026 میں متعدد پاکستانی شوبز اسٹارز شادی کے بندھن میں بندھ گئے'],
      [
        'سال نو کی تقریب کے دوران پشاور کے ارباب نیاز اسٹیڈیم میں بھگدڑ سے 1 شہری جاں بحق، متعدد زخمی',
      ],
      ['پشاور، ارباب نیاز کرکٹ اسٹیڈیم میں بھگدڑ سے ایک شخص ہلاک، 5 زخمی'],
    ]),
    [
      [[1, 2], 2],
      [[3, 4], 6],
    ],
  );
});

test('2. a box with other news on the page is never read as the report', async () => {
  const title = 'پیٹرول 2 روپے فی لیٹر مہنگا، ڈیزل کی قیمت میں کمی، نوٹیفکیشن جاری';
  const snippet = 'حکومت نے پیٹرول 2 روپے فی لیٹر مہنگا کردیا۔';
  const other = `<p>${'جامعہ کراچی کے سنڈیکیٹ نے اساتذہ کی تقرری کے لیے کمیٹی بنانے کی منظوری دی۔ '.repeat(5)}</p>`;
  const own = (times) =>
    `<p>${'حکومت نے پیٹرول کی قیمت میں 2 روپے فی لیٹر اضافہ اور ڈیزل میں کمی کردی۔ '.repeat(times)}</p>`;
  const box = `<div class="related-news"><img src="a.jpg"><a href="/b">مزید</a></div>${other}`;
  const read = async (html) => {
    const [reading] = await readArticles(
      [
        {
          article_id: 1,
          url: 'https://x.example/1',
          site: 'x.example',
          feed_url: null,
          ai_mode: 'full',
          fetch_article: true,
          is_selected: true,
          title,
          snippet,
          agency: null,
        },
      ],
      {
        download: async (url) => ({
          status: url.endsWith('/robots.txt') ? 404 : 200,
          url,
          text: url.endsWith('/robots.txt') ? '' : `<html><body>${html}</body></html>`,
        }),
        deadlineMs: Date.now() + 60000,
        sleep: async () => {},
      },
    );
    return reading;
  };
  // The report is too short to be recognised, so the text of the feed is used.
  const short = await read(own(1) + box);
  assert.equal(short.text, snippet);
  assert.equal(short.text_source, 'feed_summary');
  // The report is long enough, but the box is longer.
  const long = await read(own(4) + box);
  assert.equal(long.text_source, 'page');
  assert.match(long.text, /ڈیزل/);
  assert.doesNotMatch(long.text, /جامعہ/);
  // The workflow gives the reader the title.
  const workflow = new URL('../../../workflows/templates/code/read-articles.js', import.meta.url);
  assert.match(readFileSync(workflow, 'utf8'), /title: article\.title/);
});

test('3. a claim that only a government makes names who says it, in both languages', () => {
  const strikes = [
    whiteHouse({
      title: 'Strikes on Cuba',
      snippet: 'The strikes neutralized the drone programme in Havana, Cuba.',
    }),
  ];
  const text = (en, ur) => ({
    english: { headline: en, what_happened: `${en}.`, reading: [`${en}.`] },
    urdu: { headline: ur, what_happened: `${ur}۔`, reading: [`${ur}۔`] },
  });
  const fact = text(
    "US strikes neutralized Cuba's drone programme",
    'امریکی حملوں نے کیوبا کا ڈرون پروگرام ناکارہ بنا دیا',
  );
  const named = text(
    "White House says US strikes neutralized Cuba's drone programme",
    'وائٹ ہاؤس کا کہنا ہے کہ امریکی حملوں نے کیوبا کا ڈرون پروگرام ناکارہ بنا دیا',
  );
  for (const isLastTry of [false, true]) {
    for (const answer of [fact, { ...named, urdu: fact.urdu }, { ...named, english: fact.english }])
      assert.match(
        write(answer, strikes, { isLastTry }).refused[0].reason,
        /only a government source says this|whose claim it is/,
      );
  }
  assert.deepEqual(write(named, strikes).refused, []);
  // With an independent report the normal rules count.
  assert.deepEqual(
    write(fact, [...strikes, article(2, { title: 'Strikes', snippet: strikes[0].snippet })])
      .refused,
    [],
  );

  const check = (en, ur) =>
    hidesGovernmentClaim(
      [
        { headline: en, what_happened: `${en}.` },
        { headline: ur, what_happened: `${ur}۔` },
      ],
      [{ source: 'The White House' }],
    );
  assert.equal(check('Trump signs order on copper tariffs', 'ٹرمپ نے حکم پر دستخط کیے'), false);
  assert.equal(check('US raises tariffs on Canadian cars', 'امریکا نے ٹیرف بڑھا دیا'), false);
  assert.equal(check('Trump signs order to protect US copper', 'ٹرمپ کے دستخط'), false);
  assert.equal(check('Iran is building new missiles', 'ایران نئے میزائل بنا رہا ہے'), true);
  // An own action needs no "says" in the text.
  assert.deepEqual(
    write(text('Trump signs copper order', 'ٹرمپ نے تانبے کے حکم پر دستخط کر دیے'), [
      whiteHouse({ title: 'Copper order', snippet: 'President Trump signs the copper order.' }),
    ]).refused,
    [],
  );
  assert.match(prompt, /White House says US strikes neutralized Cuba's drone programme/);
});

test('3. political statements of the White House about the other party are left out', () => {
  const url = 'https://www.whitehouse.gov/';
  const title = 'Democrats Defend Communist Cuba — a State Sponsor of Terrorism 90 Miles from Us';
  const items = [
    [title, `${url}releases/2026/12/democrats-defend-communist-cuba/`],
    ['Fact Sheet: President Signs Act That Democrats Opposed', `${url}fact-sheets/2026/12/act/`],
    ['Adjusting Imports of Copper', `${url}presidential-actions/2026/12/copper/`],
    ['Congressional Bills Signed into Law', `${url}briefings-statements/2026/12/bills/`],
  ];
  const xml = `<rss>${items
    .map(
      ([name, link]) =>
        `<item><title>${name}</title><link>${link}</link><description>Text.</description>` +
        '<pubDate>Thu, 31 Dec 2026 20:00:00 GMT</pubDate></item>',
    )
    .join('')}</rss>`;
  const titlesOf = (id) =>
    cleanFeed(xml, { id, language: 'en', ai_mode: 'full' }, { nowMs: NOW, maxAgeHours: 48 }).map(
      (row) => row.title,
    );
  assert.deepEqual(
    titlesOf('white-house'),
    items.slice(1).map(([name]) => name),
  );
  assert.equal(titlesOf('geo').length, 4, 'other sources may report about parties');
  assert.equal(isPartyStatement({ title, source_id: 'white-house' }), true);
});

test('4. the day of an event comes from the report and its time zone, never from publishing', () => {
  const at = (iso, text, source_id = 'geo', language = 'en') => ({
    ...article(1, { source_id, snippet: text, language, published_ms: Date.parse(iso) }),
  });
  const tariff = (date, urduDate) => ({
    english: {
      headline: 'Trump signs order on Canadian cars',
      what_happened: `On ${date}, President Donald Trump signed an order on Canadian cars.`,
      reading: [`President Donald Trump signed an order on ${date}, to raise tariffs.`],
    },
    urdu: {
      headline: 'ٹرمپ نے کینیڈا کی گاڑیوں کے حکم پر دستخط کر دیے',
      what_happened: `${urduDate} کو صدر ڈونلڈ ٹرمپ نے کینیڈا کی گاڑیوں کے حکم پر دستخط کیے۔`,
      reading: [`صدر ڈونلڈ ٹرمپ نے ${urduDate} کو حکم پر دستخط کیے۔`],
    },
  });
  // Published at 02:36 on 1 January in Pakistan, which is 16:36 on 31 December in Washington.
  const order = at(
    '2026-12-31T21:36:00Z',
    'Today, President Donald Trump signed an order on Canadian cars to raise tariffs.',
    'white-house',
  );
  const wrong = write(tariff('January 1, 2027', 'یکم جنوری 2027'), [order], { isLastTry: false });
  assert.deepEqual(wrong.refused, [], 'the story is not refused for its date');
  const [{ english, urdu }] = wrong.stories;
  assert.equal(english.what_happened, 'President Donald Trump signed an order on Canadian cars.');
  assert.equal(urdu.what_happened, 'صدر ڈونلڈ ٹرمپ نے کینیڈا کی گاڑیوں کے حکم پر دستخط کیے۔');
  assert.deepEqual(english.reading, ['President Donald Trump signed an order to raise tariffs.']);
  const right = write(tariff('December 31, 2026', '31 دسمبر 2026'), [order]).stories[0];
  assert.match(right.english.what_happened, /^On December 31, 2026, President/);
  assert.match(right.urdu.what_happened, /^31 دسمبر 2026 کو/);

  // "On Wednesday" in a report of Thursday, 31 December, is 30 December.
  const law = at('2026-12-31T08:28:00Z', 'Trump signed the law on Chinese cars on Wednesday.');
  const given = daysInReports([{ ...law, text: law.snippet, time_zone: 'Asia/Karachi' }]);
  const clean = (text, language = 'english') => withoutUncertainDays(text, language, given);
  assert.equal(clean('He signed it on 30 December.'), 'He signed it on 30 December.');
  assert.equal(clean('He signed it on December 31, 2026, in Doral.'), 'He signed it in Doral.');
  assert.equal(clean('He signed it on Thursday.'), 'He signed it.');
  assert.equal(clean('He signed it on Wednesday, 31 December.'), 'He signed it on Wednesday.');
  assert.equal(clean('انہوں نے جمعرات کو دستخط کیے۔', 'urdu'), 'انہوں نے دستخط کیے۔');
  assert.equal(clean('انہوں نے بدھ کو دستخط کیے۔', 'urdu'), 'انہوں نے بدھ کو دستخط کیے۔');
  // The sentence would be wrong without the date, so the date stays and the text is refused.
  const until = {
    english: {
      headline: 'Trump extends order',
      what_happened: 'The order is valid until 5 January.',
      reading: ['It is valid.'],
    },
    urdu: {
      headline: 'ٹرمپ نے حکم میں توسیع کر دی',
      what_happened: 'حکم 5 جنوری تک نافذ ہے۔',
      reading: ['حکم نافذ ہے۔'],
    },
  };
  assert.match(write(until, [law]).refused[0].reason, /date that no report gives: 5 January/);
  // Gemini sees the local time of the source.
  const data = JSON.parse(
    writingRequest(prompt, [{ story_id: 1, articles: [order] }]).contents[0].parts[0].text,
  );
  const [sent] = data.stories[0].articles;
  assert.deepEqual(
    [sent.published, sent.published_at_source],
    ['2027-01-01 02:36', '2026-12-31 16:36 (America/New_York)'],
  );
});

test('5. a price or rule is not shown after its last day, and only the newest price counts', () => {
  const old = article(1, {
    title: 'حکومت نے ڈیزل سستا کردیا، پیٹرول کی قیمت برقرار',
    snippet: 'حکومت نے 31 دسمبر تک کے لیے پیٹرول اور ڈیزل کی نئی قیمتوں کا اعلان کیا ہے۔',
    language: 'ur',
    published_ms: Date.parse('2026-12-30T16:48:00Z'),
  });
  const fresh = article(2, {
    title: 'پیٹرول 2 روپے فی لیٹر مہنگا کردیا گیا، نوٹیفکیشن جاری',
    snippet: 'حکومت نے پیٹرول کی نئی قیمت کا اعلان کر دیا۔',
    language: 'ur',
    published_ms: Date.parse('2026-12-31T21:01:00Z'),
  });
  const valid = (title, text, iso = '2026-12-30T16:00:00Z') =>
    lastValidDay({ title, text, published_ms: Date.parse(iso) });
  assert.equal(lastValidDay({ ...old, text: old.snippet }), '2026-12-31');
  assert.equal(
    valid('Petrol price up', 'The price rose to Rs306 per litre for December 31, 2026.'),
    '2026-12-31',
  );
  assert.equal(valid('ڈیزل سستا', 'اگلے ایک روز کے لیے نئی قیمت۔'), '2026-12-31');
  assert.equal(valid('City bans drones', 'The ban is in force until 2 January.'), '2027-01-02');
  assert.equal(valid('Minister visits town', 'He stays until 31 December.'), null);
  assert.equal(
    valid('Refineries lose Rs32 billion under petrol pricing formula', 'Until 31 December.'),
    null,
  );

  const waiting = (articles) => [
    {
      story_id: 1,
      category: 'business',
      importance: 6,
      headline: articles.at(-1).title,
      published_ms: articles.at(-1).published_ms,
      articles,
    },
  ];
  const choose = (articles) =>
    chooseStoriesToWrite({
      waiting: waiting(articles),
      ready: [],
      nowMs: NOW,
      slot: '10:00',
      settings,
    });
  assert.deepEqual(choose([old]), [], 'not valid on 1 January');
  assert.deepEqual(
    choose([old, fresh])[0].articles.map(({ id }) => id),
    [2],
  );

  const price = (story_id, headline, over = {}) =>
    finished(story_id, {
      category: 'business',
      importance: 6,
      country: 'Pakistan',
      content_en: { headline, what_happened: 'The government gave the price.', ...over },
    });
  const reasonOf = (stories, nowMs) =>
    plan(stories, nowMs).left_out.find(({ story }) => story.story_id === 1)?.reason;
  const day = price(1, 'Petrol price unchanged', { valid_until: '2026-12-31' });
  assert.equal(reasonOf([day, finished(7)]), 'no longer valid');
  assert.equal(reasonOf([day], Date.parse('2026-12-31T12:00:00Z')), undefined, 'the last day');
  const older = { ...price(1, 'Petrol price unchanged'), published_ms: NOW - 5 * HOUR };
  assert.equal(reasonOf([older, price(2, 'Petrol price up by Rs2')]), 'a newer price is known');
  const emirates = { ...price(2, 'UAE fuel prices fall'), country: 'United Arab Emirates' };
  assert.equal(reasonOf([older, emirates]), undefined, 'the price of another country');

  // The last day is saved with the text.
  const [written] = write(
    {
      english: {
        headline: 'Diesel price cut by Rs2',
        what_happened: 'The government cut the diesel price by Rs2.',
        reading: ['Diesel is cheaper.'],
      },
      urdu: {
        headline: 'ڈیزل 2 روپے سستا',
        what_happened: 'حکومت نے ڈیزل 2 روپے سستا کر دیا۔',
        reading: ['ڈیزل سستا ہو گیا۔'],
      },
    },
    [article(1, { title: 'Diesel price cut by Rs2', snippet: 'It is valid until 2 January.' })],
  ).stories;
  assert.equal(written.english.valid_until, '2027-01-02');
});

test('6. a headline about a story of the email is not repeated', () => {
  const story = (headline, what_happened, source_titles) => ({
    published_ms: NOW - 3 * HOUR,
    headline,
    source_titles,
    content_en: { headline, what_happened },
    content_ur: null,
  });
  const stories = [
    story(
      '23 militants and 18 soldiers killed in Noshki operations',
      'Security forces killed 23 militants in Noshki, Balochistan. 18 soldiers died.',
      [NOSHKI, NOSHKI_UR],
    ),
    story(
      'Countries Around the World Welcome the Year 2027 with Fireworks',
      'Cities lit up the sky at midnight.',
      ['Countries around the world welcome 2027'],
    ),
  ];
  const headline = (id, title, snippet = '') => ({ id, title, snippet, published_ms: NOW });
  const covered = findCoveredHeadlines(stories, [
    headline(1, 'نوشکی میں سرحدی چوکی پر حملے میں سکیورٹی فورسز کے 18 اہلکار ہلاک: آئی ایس پی آر'),
    headline(
      2,
      'Pakistan: Dozens killed as Baloch rebels target army post',
      'The army spoke of fighting in Balochistan and another province.',
    ),
    headline(3, 'Fireworks, drones and bell tolling at new year celebrations across the world'),
    headline(4, 'Five soldiers killed in attack on army post in Bannu'),
    headline(5, 'Russia and Ukraine exchange more prisoners as new year ceasefire holds'),
    headline(6, 'Gunmen kill two in Karachi market'),
  ]);
  assert.deepEqual([...covered], [1, 2, 3]);
});

test('6. the suicide of a private person is not in the email', () => {
  const real = [
    ['26-Year-Old Man Dies After Jumping In Front Of Delhi Metro Train: Cops', ''],
    ['Student found dead, suicide suspected', ''],
    ['لاہور میں نوجوان نے خودکشی کرلی', ''],
  ];
  for (const [title, text] of real) assert.equal(isPrivateSuicide(title, text), true, title);
  for (const title of [
    'Suicide bombing kills 12 in Peshawar',
    'Suicide attack on checkpoint',
    'Former minister dies by suicide',
    'Suicide rates fall, study finds',
    'خودکش حملے میں 5 اہلکار شہید',
    'Man dies after bus hits train',
  ])
    assert.equal(isPrivateSuicide(title), false, title);
  const row = (id, title) => ({
    ...article(id, { title, ai_mode: 'headline_only' }),
    story_id: null,
    region: 'world',
    category_hint: 'world',
    trust_weight: 1,
    fetched_ms: NOW,
  });
  const shown = chooseHeadlines({
    articles: [row(1, real[0][0]), row(2, 'Parliament of Norland elects a new speaker')],
    pairs: [],
    shownBeforeMs: 0,
    nowMs: NOW,
    settings,
  });
  assert.deepEqual(
    shown.map(({ title }) => title),
    ['Parliament of Norland elects a new speaker'],
  );
});

test('7. the oil price does not take the place of the event that moved it', () => {
  const war = 'Iran says it is ready for renewed war as Trump weighs resuming strikes';
  const oil = 'Oil prices up 5% after report that US is weighing new Iran strikes';
  const stocks = 'Oil prices surge on Iran worries, stocks struggle at year-end';
  assert.equal(mayBeSameEvent(war, oil), false);
  assert.equal(mayBeSameEvent(oil, stocks), true);
  assert.equal(
    mayBeSameEvent(war, "Iran says 'loaded, locked' against threat of renewed US strikes"),
    true,
  );
  const candidates = [oil, war, stocks].map((title, i) => ({
    ...article(i + 1, { title, snippet: '' }),
    article_ids: [i + 1],
    full_article_ids: [i + 1],
    linked_story_id: null,
  }));
  const sorted = sortedStories(candidates, [
    {
      article_ids: [1, 2, 3],
      existing_story_id: null,
      category: 'world',
      importance: 8,
      status: 'new',
    },
  ]);
  assert.deepEqual(
    sorted.map((story) => story.article_ids),
    [[1, 3], [2]],
  );
});

test('8. an Urdu word with Latin letters inside is refused', () => {
  for (const isLastTry of [false, true])
    assert.throws(
      () => cleanScript('وزیر دفاع یاشار گüler نے کہا', 'urdu', isLastTry),
      /Latin letters inside an Urdu word/,
    );
  assert.equal(cleanScript('کمپنی نے GPT-5 متعارف کرایا', 'urdu'), 'کمپنی نے GPT-5 متعارف کرایا');
});
