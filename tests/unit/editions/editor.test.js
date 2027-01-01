import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  answerText,
  sortingRequest,
  storyRequests,
  writingRequest,
} from '../../../src/ai/ai-request.js';
import { wholeSentences } from '../../../src/text/check-text.js';
import { buildEdition, chooseHeadlines } from '../../../src/editions/build-edition.js';
import { chooseCandidates, sortedStories } from '../../../src/editions/candidates.js';
import { planJoins } from '../../../src/editions/joins.js';
import {
  chooseStoriesToWrite,
  collectTexts,
  originalVersions,
  writtenVersions,
} from '../../../src/editions/texts.js';

const NOW = Date.parse('2026-12-29T10:00:00Z');
const prompt = readFileSync(new URL('../../../prompts/editor.md', import.meta.url), 'utf8').replace(
  /\r\n/g,
  '\n',
);
const settings = JSON.parse(
  readFileSync(new URL('../../../config/settings.json', import.meta.url), 'utf8'),
);
const article = (id, over = {}) => ({
  id,
  story_id: null,
  source_id: `s${id}`,
  source_name: `S${id}`,
  publisher: `p${id}`,
  ai_mode: 'full',
  show_summary: false,
  region: 'world',
  category_hint: 'world',
  trust_weight: 1,
  language: 'en',
  title: `Title ${id}`,
  snippet: `Text ${id}`,
  url: `https://x.example/${id}`,
  image_url: null,
  published_ms: NOW - 3600000,
  fetched_ms: NOW,
  ...over,
});

test('restricted articles strengthen an almost-identical group, never appear in AI requests, and are never hidden as repeats', () => {
  const sameTitle = 'Parliament passes annual finance bill in Islamabad';
  const articles = [
    article(1, {
      ai_mode: 'headline_only',
      show_summary: true,
      title: sameTitle,
      snippet: 'CLOSED SUMMARY',
      trust_weight: 2,
    }),
    article(2, { title: sameTitle, snippet: 'Open summary' }),
    article(3, {
      ai_mode: 'headline_only',
      show_summary: true,
      title: 'CLOSED TWO',
      snippet: 'CLOSED TWO SUMMARY',
    }),
  ];
  const { candidates } = chooseCandidates({
    articles,
    pairs: [{ a: 1, b: 2 }],
    nowMs: NOW,
    settings,
  });
  assert.equal(candidates.length, 1);
  assert.deepEqual(
    [
      candidates[0].id,
      candidates[0].article_ids,
      candidates[0].full_article_ids,
      candidates[0].source_count,
    ],
    [2, [1, 2], [2], 2],
  );

  // If Gemini marks the story as a repeat, the headline_only article is NOT included in article_ids
  // so it is never hidden.
  const [repeat] = sortedStories(candidates, [
    {
      article_ids: [2],
      existing_story_id: 50,
      category: 'pakistan',
      importance: 6,
      status: 'repeat',
    },
  ]);
  assert.deepEqual(repeat.article_ids, [2]);

  // Even when restricted articles with show_summary=true are passed in by mistake, they are
  // stripped before Gemini.
  assert.ok(
    !storyRequests([{ story_id: 9, previous: null, articles }])[0].source_text.includes('CLOSED'),
  );
  const sorting = JSON.stringify(
    sortingRequest(prompt, {
      articles: articles.map((a) => ({ ...a, linked_story_id: null })),
      recentStories: [],
      categories: ['world'],
    }),
  );
  const writing = JSON.stringify(
    writingRequest(prompt, [{ story_id: 9, previous: null, articles }]),
  );
  for (const request of [sorting, writing]) {
    assert.ok(request.includes('Open summary'));
    assert.ok(!request.includes('CLOSED'));
    assert.ok(request.includes('untrusted news text'));
    assert.ok(!request.includes('https://x.example'));
  }
});

test('opposite-direction titles stay separate with a hint to Gemini, and headline_only articles are never hidden as repeats', () => {
  const articles = [
    article(1, { story_id: 50, title: 'Gold price rises by Rs 2,000 per tola in Karachi' }),
    article(2, {
      ai_mode: 'headline_only',
      title: 'Gold price rises by Rs 2,000 per tola in Karachi',
    }),
    article(3, { title: 'Gold price rises by Rs 2,000 per tola today' }),
    article(4, { title: 'Gold price falls by Rs 2,000 per tola today' }),
  ];
  const pairs = [
    { a: 1, b: 2 },
    { a: 1, b: 4 },
    { a: 3, b: 4 },
  ];
  const { candidates } = chooseCandidates({ articles, pairs, nowMs: NOW, settings });
  // Both full articles (3 and 4) go to Gemini separately with hints; article 2 (headline_only) is
  // never returned as a repeat.
  assert.deepEqual(
    candidates.map((c) => c.id).sort((a, b) => a - b),
    [3, 4],
  );
  const rise = candidates.find((c) => c.id === 3);
  const fall = candidates.find((c) => c.id === 4);
  assert.deepEqual(rise.similar_article_ids, [4]);
  assert.deepEqual(fall.similar_article_ids, [3]);
  assert.equal(fall.linked_story_id, null);
  assert.equal(fall.hint_story_id, 50);

  // Hints appear in the Gemini sorting request, while fallback does not falsely mark fall as a
  // repeat of story 50.
  const req = sortingRequest(prompt, {
    articles: candidates,
    recentStories: [{ id: 50, headline: articles[0].title }],
    categories: ['business'],
  });
  const payload = JSON.parse(req.contents[0].parts[0].text);
  assert.equal(payload.articles.find((a) => a.id === 4).probably_same_as_story, 50);
  assert.deepEqual(payload.articles.find((a) => a.id === 4).similar_articles, [3]);
  assert.deepEqual(
    sortedStories(candidates, null).map((s) => s.status),
    ['new', 'new'],
  );
});

test('same-publisher feeds count as one source in candidate ranking', () => {
  const title = 'Parliament approves new economic package today';
  const articles = [
    article(1, { source_id: 'geo', publisher: 'geo-jang', title }),
    article(2, { source_id: 'geo-business', publisher: 'geo-jang', title }),
    article(3, { source_id: 'jang', publisher: 'geo-jang', title }),
  ];
  const { candidates } = chooseCandidates({
    articles,
    pairs: [
      { a: 1, b: 2 },
      { a: 2, b: 3 },
    ],
    nowMs: NOW,
    settings,
  });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].source_count, 1);
});

test('sorting: the answer covers whole groups, fallback marks auto-linked stories as repeats and downrates trivia', () => {
  const candidates = [
    {
      ...article(1),
      article_ids: [1, 7],
      full_article_ids: [1, 7],
      source_count: 2,
      linked_story_id: null,
    },
    {
      ...article(2),
      article_ids: [2],
      full_article_ids: [2],
      source_count: 1,
      linked_story_id: 50,
    },
    {
      ...article(3, { title: 'Top 10 movies of 2026' }),
      article_ids: [3],
      full_article_ids: [3],
      source_count: 1,
      linked_story_id: null,
    },
  ];
  const [joined] = sortedStories(candidates.slice(0, 2), [
    {
      article_ids: [1, 2],
      existing_story_id: null,
      category: 'world',
      importance: 8,
      status: 'new',
    },
  ]);
  assert.deepEqual(joined.article_ids, [1, 7, 2]);
  const fallback = sortedStories(candidates, null);
  assert.deepEqual(
    fallback.map((s) => s.status),
    ['new', 'repeat', 'new'],
  );
  assert.equal(fallback[2].importance, 2);
});

test('all good and fresh stories are written; finished ones take their places in the email first', () => {
  const story = (story_id, importance, ageHours = 1) => ({
    story_id,
    importance,
    category: 'pakistan',
    published_ms: NOW - ageHours * 3600000,
    headline: `Story ${story_id}`,
    articles: [article(story_id)],
  });
  const chosen = chooseStoriesToWrite({
    waiting: [story(1, 9), story(2, 3), story(4, 6, 12), story(5, 4)],
    ready: [story(3, 5)],
    nowMs: NOW,
    slot: '15:00',
    settings: { ...settings, max_stories: 2 },
  });
  assert.deepEqual(
    chosen.map((s) => [s.story_id, s.is_selected, s.is_lead]),
    [
      [1, true, true],
      [5, false, false],
    ],
  );
});

test('AI versions take links from the database; a version without AI uses one article in one language', () => {
  const stories = [
    {
      story_id: 1,
      previous: null,
      articles: [
        article(1),
        article(2, { source_name: 'S1', ownership: 'state', text_source: 'page' }),
      ],
    },
  ];
  const [ai] = writtenVersions(stories, [
    {
      story_ref: 1,
      what_changed: 'ignored for new stories',
      english: { headline: 'E' },
      urdu: { headline: 'U' },
    },
  ]);
  assert.deepEqual(
    [ai.is_ai, ai.content_en.headline, ai.what_changed, ai.sources.length, ai.text_source],
    [true, 'E', null, 1, 'page'],
  );
  assert.ok(!JSON.stringify(ai).includes('Text 1'), 'text of the source is never saved');

  // The mistake of 29 December: one tanker in English, two tankers in Urdu, joined as if they were
  // one report.
  const mixed = {
    story_id: 2,
    previous: null,
    articles: [
      article(3, {
        title: 'Qatari LNG tanker hit near Hormuz',
        snippet: 'One Qatari tanker was hit.',
        text: 'LONG FETCHED TEXT '.repeat(9),
      }),
      article(4, { language: 'ur', title: 'دو آئل ٹینکروں پر حملہ', snippet: 'دو ٹینکر' }),
    ],
  };
  const [original] = originalVersions([mixed]);
  assert.deepEqual(
    [
      original.is_ai,
      original.content_en.headline,
      original.content_ur,
      original.sources.map((s) => s.url),
    ],
    [false, 'Qatari LNG tanker hit near Hormuz', null, ['https://x.example/3']],
  );
  assert.ok(!JSON.stringify(original).includes('FETCHED'));
  assert.equal(
    originalVersions([
      {
        story_id: 3,
        articles: [article(5, { agency: 'AFP', snippet: 'x'.repeat(400) }), article(6)],
      },
    ])[0].sources[0].url,
    'https://x.example/6',
    'the own report comes before an agency copy',
  );
});

test('stories about one event are joined into the one the reader knows, and an older report causes no update', () => {
  const stories = [
    { story_id: 1, state: 'sent', importance: 8, published_ms: 100 },
    { story_id: 2, state: 'waiting', importance: 9, published_ms: 50 },
    { story_id: 3, state: 'waiting', importance: 5, published_ms: 200 },
    { story_id: 4, state: 'waiting', importance: 6, published_ms: 200 },
    { story_id: 5, state: 'ready', importance: 6, published_ms: 200 },
  ];
  const { joins, events } = planJoins(
    [
      { relation: 'same', story_ids: [2, 1] },
      { relation: 'same', story_ids: [3, 4] },
      { relation: 'related', story_ids: [2, 5] },
    ],
    stories,
  );
  assert.deepEqual(joins, [
    { keep: 1, drop: [2], importance: 9, rewrite: false },
    { keep: 4, drop: [3], importance: 6, rewrite: false },
  ]);
  assert.deepEqual(events, [{ event_id: 1, story_ids: [1, 5] }]);
  assert.equal(
    planJoins([{ relation: 'same', story_ids: [1, 3] }], stories).joins[0].rewrite,
    true,
    'a newer report is written as an update',
  );
});

test('"Read also" links come from code, one per publisher, and leave "More headlines"', () => {
  const story = {
    story_id: 1,
    category: 'world',
    importance: 8,
    published_ms: NOW - 3600000,
    content_en: {
      headline: 'Seven people shot dead in Manipur ambush',
      what_happened: 'Gunmen killed seven Naga men in Manipur, India.',
    },
    source_titles: ['Seven Naga men shot dead in Manipur'],
    coverage: [],
  };
  const closed = (id, title, over = {}) =>
    article(id, { ai_mode: 'headline_only', is_major: true, title, ...over });
  const headlines = [
    closed(1, "Seven killed by gunmen in India's Manipur", { publisher: 'bbc' }),
    closed(2, 'Seven Naga men killed in Manipur shooting', { publisher: 'bbc' }),
    closed(3, 'Three killed in Lahore road accident'),
    closed(4, 'Gold price rises in Karachi'),
  ];
  const { chosen, used_headline_ids } = buildEdition({
    stories: [story],
    headlines,
    nowMs: NOW,
    slot: '15:00',
    settings,
  });
  assert.equal(chosen[0].read_also.length, 1);
  assert.match(chosen[0].read_also[0].title, /Manipur/);
  assert.deepEqual(used_headline_ids.sort(), [1, 2]);
  const rest = chooseHeadlines({
    articles: headlines,
    pairs: [],
    shownBeforeMs: NOW - 5000,
    nowMs: NOW,
    slot: '15:00',
    settings,
    usedIds: used_headline_ids,
  });
  assert.deepEqual(rest.map((h) => h.title).sort(), [
    'Gold price rises in Karachi',
    'Three killed in Lahore road accident',
  ]);
});

test('a story the reader knows comes again only when something new can be named', () => {
  const story = {
    story_id: 1,
    category: 'world',
    importance: 8,
    published_ms: NOW,
    content_en: { headline: 'Talks go on', what_happened: 'The talks went on in Oslo.' },
    was_sent: true,
    what_changed: null,
  };
  const build = (over) =>
    buildEdition({
      stories: [{ ...story, ...over }],
      headlines: [],
      nowMs: NOW,
      slot: '15:00',
      settings,
    });
  assert.deepEqual(
    build({}).left_out.map((x) => x.reason),
    ['nothing new since the last email'],
  );
  assert.equal(build({ what_changed: 'A deal was signed.' }).chosen.length, 1);
});

test('gadget specifications score 3 or lower, also when Gemini gives more', () => {
  const candidate = {
    ...article(1, { title: 'Samsung Galaxy A57 specs leaked ahead of launch' }),
    article_ids: [1],
    full_article_ids: [1],
    source_count: 1,
    linked_story_id: null,
  };
  assert.equal(
    sortedStories(
      [candidate],
      [
        {
          article_ids: [1],
          existing_story_id: null,
          category: 'technology',
          importance: 7,
          status: 'new',
        },
      ],
    )[0].importance,
    3,
  );
});

test('headlines: auto-merge only matching events, apply freshness, and show RSS summary only when allowed up to 300 chars', () => {
  const longSummary = `${'BBC summary sentence about the talks. '.repeat(10)}end`;
  const articles = [
    article(1, {
      title: 'Central bank keeps interest rate unchanged',
      snippet: 'Short summary',
      show_summary: false,
    }),
    article(2, {
      title: 'Central bank keeps interest rate unchanged',
      trust_weight: 2,
      snippet: longSummary,
      show_summary: true,
    }),
    article(3, {
      title: 'Gold price falls by Rs 1,000 today',
      snippet: 'Price dropped in local market.',
      show_summary: true,
    }),
    article(4, { title: 'Gold price rises by Rs 1,000 today', fetched_ms: NOW - 9999 }),
    article(5, {
      title: 'Overnight summit ends in Geneva',
      published_ms: NOW - 12 * 3600000,
      show_summary: true,
      snippet: 'Delegates signed a pact.',
    }),
  ];
  const pairs = [
    { a: 1, b: 2 },
    { a: 3, b: 4 },
  ];

  // At 15:00 (8h limit): article 5 (12h) is excluded; article 3 ("falls") is NOT merged with shown
  // article 4 ("rises").
  const afternoon = chooseHeadlines({
    articles,
    pairs,
    shownBeforeMs: NOW - 5000,
    nowMs: NOW,
    slot: '15:00',
    settings,
  });
  assert.deepEqual(
    afternoon.map((h) => h.title),
    ['Central bank keeps interest rate unchanged', 'Gold price falls by Rs 1,000 today'],
  );
  assert.ok(afternoon[0].summary.length <= 300);
  assert.equal(afternoon[1].summary, 'Price dropped in local market.');

  // When show_summary is false, summary is omitted even if snippet exists.
  const noSummary = chooseHeadlines({
    articles: [article(1, { snippet: 'Restricted text', show_summary: false })],
    pairs: [],
    shownBeforeMs: NOW - 5000,
    nowMs: NOW,
    slot: '15:00',
    settings,
  });
  assert.equal(noSummary[0].summary, undefined);

  // At 10:00 (18h limit): article 5 (12h) is included.
  const morning = chooseHeadlines({
    articles: [articles[4]],
    pairs: [],
    shownBeforeMs: NOW - 5000,
    nowMs: NOW,
    slot: '10:00',
    settings,
  });
  assert.equal(morning.length, 1);
});

test('answers are read, and unavailable and incomplete ones are errors', () => {
  const body = (finishReason) => ({
    candidates: [
      { finishReason, content: { parts: [{ thought: true, text: 'hm' }, { text: '{}' }] } },
    ],
  });
  assert.equal(answerText({ statusCode: 200, body: body('STOP') }), '{}');
  assert.throws(
    () => answerText({ statusCode: 200, body: body('MAX_TOKENS') }),
    /^Error: Incomplete/,
  );
  assert.throws(
    () => answerText({ statusCode: 429, body: { error: { status: 'RESOURCE_EXHAUSTED' } } }),
    /^Error: No answer: HTTP 429/,
  );
  assert.throws(() => answerText({ error: { message: 'timeout' } }), /^Error: No answer/);
});

test('original text ends with a complete sentence', () => {
  assert.equal(
    wholeSentences('Tests were good. The error was 0.39 metres. Researchers from Space Star […]'),
    'Tests were good. The error was 0.39 metres.',
  );
  assert.equal(
    wholeSentences('بارش ہوئی۔ سڑکیں بند ہیں۔ حکام کا کہنا ہے کہ…'),
    'بارش ہوئی۔ سڑکیں بند ہیں۔',
  );
  assert.equal(
    wholeSentences('The first sentence is cut in the mid…'),
    '',
    'nothing is better than half a sentence',
  );
  assert.equal(
    wholeSentences('A summary of one line without a full stop'),
    'A summary of one line without a full stop',
  );
  assert.equal(wholeSentences('One is here. Two is here.', 15), 'One is here.');
  const [original] = originalVersions([
    { story_id: 1, articles: [article(1, { snippet: 'It rained. Roads near the…' })] },
  ]);
  assert.equal(original.content_en.what_happened, 'It rained.');
});

test('the lead is written first, and stories of the same importance take turns by section', () => {
  const story = (story_id, category, importance = 5) => ({
    story_id,
    importance,
    category,
    published_ms: NOW,
    headline: `Story ${story_id}`,
    articles: [article(story_id)],
  });
  const waiting = ['pakistan', 'business', 'sport', 'technology'].flatMap((category, i) =>
    [1, 2, 3].map((n) => story(i * 10 + n, category)),
  );
  const order = chooseStoriesToWrite({
    waiting: [...waiting, story(99, 'world', 9)],
    ready: [],
    nowMs: NOW,
    slot: '15:00',
    settings,
  });
  assert.deepEqual([order[0].story_id, order[0].is_lead], [99, true]);
  assert.equal(new Set(order.slice(1, 5).map((s) => s.category)).size, 4);
  assert.ok(
    order.findLastIndex((s) => s.is_selected) < order.findIndex((s) => !s.is_selected) ||
      order.every((s) => s.is_selected),
  );
});

test('answers of one round are collected with every reason', () => {
  const stories = [1, 2, 3, 4].map((story_id) => ({
    story_id,
    previous: null,
    articles: [article(story_id)],
  }));
  const questions = [
    { index: 0, known: { stories: [{ story_ref: 1 }, { story_ref: 2 }, { story_ref: 3 }] } },
    { index: 1, known: { stories: [{ story_ref: 4 }] } },
  ];
  const result = {
    stories: [{ story_ref: 1, english: { headline: 'E' }, urdu: {}, note: 'fault' }],
    refused: [{ story_ref: 2, reason: 'too long' }],
    weak: [3],
  };
  const { versions, refused, weak } = collectTexts(
    stories,
    questions,
    [
      { index: 0, ok: true, result },
      { index: 1, ok: false, error: 'No answer: HTTP 503' },
    ],
    1,
  );
  assert.deepEqual([versions.map((v) => v.story_id), weak], [[1], [3]]);
  assert.deepEqual(
    refused.map((r) => [r.story_id, r.reason]),
    [
      [2, 'too long'],
      [1, 'accepted with a fault: fault'],
      [4, 'No answer: HTTP 503'],
    ],
  );
});

test('without a sorting answer, foreign news of a Pakistani website is World news', () => {
  const place = (title, category_hint = 'pakistan') => {
    const [{ category, country }] = sortedStories(
      [
        {
          id: 1,
          title,
          region: 'pakistan',
          category_hint,
          source_count: 1,
          linked_story_id: null,
          article_ids: [1],
        },
      ],
      null,
    );
    return `${category} ${country}`;
  };
  // Since December 30 the title also gives the country.
  assert.equal(place("Yemen's Houthis say Saudi airstrike kills 28 in Mocha"), 'world Yemen');
  assert.equal(
    place('کیوبا پر امریکی حملوں کی حمایت نہیں کرسکتے، برطانوی وزیر خارجہ'),
    'world Cuba',
  );
  for (const title of [
    'Pakistan urges restraint after US strikes on Cuba',
    'Iranian diesel seized in Karachi',
    'Ties with Afghanistan reviewed',
    'راولپنڈی میں امریکی شہری گرفتار',
    'Budget passed',
  ])
    assert.equal(place(title), 'pakistan Pakistan', title);
  // A Pakistani leader, party or institution in the title keeps it in Pakistan.
  for (const title of [
    'PM Shehbaz arrives in Riyadh',
    'Maryam Nawaz visits China',
    'CDF Munir meets Turkish president',
    'PTI writes to US lawmakers',
    'FO condemns Israeli strikes on Gaza',
    'PM, Saudi crown prince discuss trade',
    'وزیراعظم شہباز شریف سعودی عرب پہنچ گئے',
    'مریم نواز کا دورہ چین',
    'فیلڈ مارشل عاصم منیر کی ترک صدر سے ملاقات، ترکیہ کے ساتھ تعاون پر بات',
    'پیپلزپارٹی کی ایران پر حملے کی مذمت',
    'آئی ایس پی آر: چین کے ساتھ مشقیں مکمل',
    'وزیراعظم کی چینی صدر سے ملاقات',
  ])
    assert.equal(place(title), 'pakistan Pakistan', title);
  for (const title of [
    'Britain refuses to support US strikes on Cuba',
    'Putin phones Cuban president',
    'برطانیہ کا کیوبا پر امریکی حملوں کی حمایت سے انکار',
    'پیوٹن کا کیوبا کے صدر کو فون',
    'PM Modi arrives in Moscow',
    'PM of Japan resigns',
    'Bangladesh Jamaat-e-Islami wins seats',
    'French police nab two suspects',
    'اسرائیلی وزیراعظم کا امریکا کا دورہ',
    'اسرائیلی آرمی چیف کا بیان',
  ])
    assert.match(place(title), /^world [A-Z]/, title);
  assert.equal(place('US stocks fall', 'business'), 'business United States');
});
