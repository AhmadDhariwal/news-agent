// The rules of January 1: the last try, whose claim it is, numbers, the order of requests, original
// texts, places and round-ups. All texts are invented.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { storyRequests } from '../../../src/ai/ai-request.js';
import { validateWriting } from '../../../src/ai/writing-validation.js';
import { buildEdition } from '../../../src/editions/build-edition.js';
import { sortedStories } from '../../../src/editions/candidates.js';
import { planEdition } from '../../../src/editions/edition-plan.js';
import { isRoundUp } from '../../../src/editions/rank.js';
import {
  chooseStoriesToWrite,
  orderOthers,
  originalVersions,
  storiesToWriteAgain,
} from '../../../src/editions/texts.js';
import { withoutCaptions } from '../../../src/text/captions.js';
import { inventedNumbers, numbersDoNotFit, numbersIn } from '../../../src/text/check-text.js';

const NOW = Date.parse('2026-12-31T19:00:00Z'); // 1 January, 00:00 in Pakistan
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
  published_ms: NOW - 6 * HOUR,
  ...over,
});

const SOURCE =
  'The army press office (Inter-Services Public Relations) said 23 fighters and 18 soldiers died in Norhal, Velmora. General Oskar Lindqvist visited the town.';
const EN = {
  headline: 'Army says 23 fighters and 18 soldiers died in Norhal',
  what_happened: 'The army says 23 fighters and 18 soldiers died in Norhal, Velmora.',
  reading: ['The town was calm again in the evening.'],
};
const UR = {
  headline: 'فوج کے مطابق نورہال میں 23 جنگجو اور 18 فوجی ہلاک',
  what_happened: 'فوج کے مطابق ویلمورا کے شہر نورہال میں 23 جنگجو اور 18 فوجی ہلاک ہوئے۔',
  reading: ['شام کو شہر میں سکون تھا۔'],
};
const write = (
  { en = {}, ur = {}, source = SOURCE, language = 'en', ...over } = {},
  options = { isLastTry: true },
) => {
  const answer = {
    story_ref: 1,
    section: 'world',
    kind: 'event',
    deaths: null,
    claim_by: null,
    claim_about: null,
    place: null,
    names: [],
    english: { ...EN, ...en },
    urdu: { ...UR, ...ur },
    ...over,
  };
  const requests = storyRequests([
    {
      story_id: 1,
      previous: null,
      category: 'world',
      articles: [article(1, { title: 'News', snippet: source, language })],
    },
  ]);
  return validateWriting(JSON.stringify({ stories: [answer] }), requests, options);
};
const reasonOf = (result) => result.refused[0]?.reason ?? '';

test('1. the last try refuses contradictions, and accepts what one language leaves out', () => {
  const place = { english: 'Norhal, Velmora', urdu: 'نورہال، ویلمورا' };
  const general = { english: 'Oskar Lindqvist', urdu: 'اوسکر لنڈکوسٹ' };
  const visit = `${EN.what_happened} General Oskar Lindqvist visited it.`;
  const leftOut = [
    [
      'a place',
      {
        place,
        ur: {
          headline: 'فوج کے مطابق 23 جنگجو اور 18 فوجی ہلاک',
          what_happened: 'فوج کے مطابق 23 جنگجو اور 18 فوجی ہلاک ہوئے۔',
        },
      },
      /where it happened: Norhal/,
    ],
    ['a name', { names: [general], en: { what_happened: visit } }, /names Oskar Lindqvist/],
    [
      'a number',
      {
        ur: {
          headline: 'فوج کے مطابق نورہال میں 23 جنگجو ہلاک',
          what_happened: 'فوج کے مطابق نورہال میں 23 جنگجو ہلاک ہوئے۔',
        },
      },
      /has the number 18/,
    ],
  ];
  for (const [name, change, expected] of leftOut) {
    assert.match(reasonOf(write(change, { isLastTry: false })), expected, `${name}, first try`);
    const last = write(change);
    assert.deepEqual(last.refused, [], `${name}, last try`);
    assert.match(last.stories[0].note, expected, `${name} is noted`);
    assert.match(
      reasonOf(write(change, { isLastTry: true, mayWait: true })),
      expected,
      `${name}: a story for a later email waits`,
    );
  }

  const contradictions = [
    [
      'another number',
      {
        ur: {
          headline: 'فوج کے مطابق نورہال میں 23 جنگجو اور 81 فوجی ہلاک',
          what_happened: 'فوج کے مطابق نورہال میں 23 جنگجو اور 81 فوجی ہلاک ہوئے۔',
        },
        source: `${SOURCE} The town has 81 shops.`,
      },
      /different numbers: 18 and 81/,
    ],
    [
      'another country',
      {
        en: { what_happened: `${EN.what_happened} Peru sent help.` },
        ur: { what_happened: `${UR.what_happened} چلی نے مدد بھیجی۔` },
        source: `${SOURCE} Peru and Chile sent help.`,
      },
      /different places: peru and chile/,
    ],
    [
      'another place in the answer',
      { place: { english: 'Lima, Peru', urdu: 'ہوانا، کیوبا' } },
      /different places/,
    ],
    [
      'another person',
      {
        names: [general, { english: 'Mirela Kovac', urdu: 'میریلا کوواچ' }],
        en: { what_happened: visit },
        ur: { what_happened: `${UR.what_happened} میریلا کوواچ نے دورہ کیا۔` },
        source: `${SOURCE} Mirela Kovac came later.`,
      },
      /different people: Oskar Lindqvist and Mirela Kovac/,
    ],
    [
      'another day of the month',
      {
        en: { what_happened: `${EN.what_happened} It was on 30 December.` },
        ur: { what_happened: `${UR.what_happened} یہ 29 دسمبر کو ہوا۔` },
        source: `${SOURCE} It began on 29 December and ended on 30 December.`,
      },
      /different dates: 30 December and 29 December/,
    ],
    [
      'a name that is not in the source',
      {
        names: [{ english: 'Tomas Brandvik', urdu: 'ٹامس برانڈوک' }],
        en: { what_happened: `${EN.what_happened} Tomas Brandvik visited it.` },
      },
      /names Tomas Brandvik, and it is not in the source/,
    ],
  ];
  for (const [name, change, expected] of contradictions)
    assert.match(reasonOf(write(change)), expected, name);
});

test('2. in the last try the source of a claim may stand anywhere, but not be missing', () => {
  const claim = {
    claim_by: { english: 'Inter-Services Public Relations', urdu: 'انٹر سروسز پبلک ریلیشنز' },
    claim_about: 'number',
    en: {
      headline: '23 fighters and 18 soldiers killed in Norhal',
      what_happened: '23 fighters and 18 soldiers died in Norhal. ISPR said the town is calm.',
    },
    ur: {
      headline: 'نورہال میں 23 جنگجو اور 18 فوجی ہلاک',
      what_happened:
        'نورہال میں 23 جنگجو اور 18 فوجی ہلاک ہوئے۔ آئی ایس پی آر کے مطابق شہر میں سکون ہے۔',
    },
  };
  assert.match(reasonOf(write(claim, { isLastTry: false })), /whose claim it is/);
  assert.deepEqual(write(claim).refused, []);
  const inHeadline = {
    ...claim,
    en: {
      headline: '23 fighters and 18 soldiers killed in Norhal: ISPR',
      what_happened: '23 fighters and 18 soldiers died in Norhal.',
    },
  };
  assert.deepEqual(write(inHeadline).refused, []);
  for (const [name, change] of [
    [
      'English',
      { en: { ...claim.en, what_happened: '23 fighters and 18 soldiers died in Norhal.' } },
    ],
    ['Urdu', { ur: { ...claim.ur, what_happened: 'نورہال میں 23 جنگجو اور 18 فوجی ہلاک ہوئے۔' } }],
  ])
    assert.match(
      reasonOf(write({ ...claim, ...change })),
      /whose claim it is/,
      `missing in ${name}`,
    );
});

test('3. an amount is understood in every form, and an invented number stays refused', () => {
  const invented = (text, source) => inventedNumbers(text, numbersIn(source));
  const reserves =
    'Reserves increased by $144 million to $22.69 billion in the week to December 24. They rose by nearly $7 billion.';
  for (const text of [
    '$7 billion',
    '7 ارب ڈالر',
    'سات ارب ڈالر',
    '14 کروڑ 40 لاکھ ڈالر',
    '22 ارب 69 کروڑ ڈالر',
    'بائیس ارب 69 کروڑ ڈالر',
    '24 دسمبر',
  ])
    assert.deepEqual(invented(text, reserves), [], text);
  assert.deepEqual(invented('$8 billion', reserves), [8e9]);
  assert.deepEqual(invented('22 ارب 96 کروڑ', '$12.69 billion').length, 2);
  for (const [text, source] of [
    ['£662 million', '662 ملین پاؤنڈ'],
    ['66 کروڑ 20 لاکھ پاؤنڈ', '662 million pounds'],
    ['12 کروڑ 4 لاکھ', '120.4 million rows'],
    ['120', 'one hundred and twenty people'],
    ['15 million', 'ڈیڑھ کروڑ'],
    ['350 prisoners', 'ساڑھے تین سو قیدی'],
    ['1 million', 'a million people'],
  ])
    assert.deepEqual(invented(text, source), [], `${text} from ${source}`);

  // The report is from 31 December 2026, Pakistan time. Gemini gets that date as "published".
  const dated = (date, urduDate) => ({
    en: { what_happened: `${EN.what_happened} It was on ${date}.` },
    ur: { what_happened: `${UR.what_happened} یہ ${urduDate} کو ہوا۔` },
  });
  assert.deepEqual(
    write(dated('31 December 2026', '31 دسمبر 2026'), { isLastTry: false }).refused,
    [],
  );
  assert.deepEqual(write(dated('December 31, 2026', '31 دسمبر 2026')).refused, []);
  assert.match(
    reasonOf(write(dated('28 December 2026', '28 دسمبر 2026'))),
    /english what_happened has a number that is not in the source: 28/,
    'another date is invented, and the reason names the number',
  );
  assert.match(
    reasonOf(write({ en: { what_happened: `${EN.what_happened} 31 houses burned.` } })),
    /not in the source: 31/,
    'a number that is no date',
  );
});

const waitingStory = (story_id, category, importance) => ({
  story_id,
  category,
  importance,
  headline: `Story ${story_id}`,
  published_ms: NOW - HOUR,
  articles: [article(story_id, { published_ms: NOW - HOUR })],
});

test('4. this email comes first, and in it the most important stories', () => {
  const sections = ['pakistan', 'world', 'business', 'technology', 'sport', 'entertainment'];
  const waiting = sections.flatMap((category, i) =>
    Array.from({ length: 12 }, (_, n) => waitingStory(i * 100 + n + 1, category, 4 + (n % 5))),
  );
  const order = chooseStoriesToWrite({ waiting, ready: [], nowMs: NOW, slot: '10:00', settings });
  const selected = order.filter((story) => story.is_selected);
  assert.ok(selected.length >= 20 && order.length > selected.length);
  assert.deepEqual(order.slice(0, selected.length), selected, 'later editions come last');
  const falls = (list) =>
    list.every((story, i) => i === 0 || list[i - 1].importance >= story.importance);
  assert.ok(selected[0].is_lead && falls(selected.slice(1)), 'most important first');
  assert.ok(falls(order.slice(selected.length)));

  const again = storiesToWriteAgain(
    [
      { story_id: 1, importance: 5, is_selected: true },
      { story_id: 2, importance: 8, is_selected: true },
      { story_id: 3, importance: 6, is_selected: true, is_lead: true },
      { story_id: 4, importance: 9, is_selected: false },
    ],
    [1, 2, 3, 4].map((story_id) => ({ story_id, reason: 'too long' })),
  );
  assert.deepEqual(
    again.map((story) => story.story_id),
    [3, 2, 1],
  );
  // A section with an original text has a place in this email for an explained story.
  const others = orderOthers(
    [
      { story_id: 1, category: 'sport', importance: 5, is_selected: true },
      { story_id: 2, category: 'world', importance: 8 },
      { story_id: 3, category: 'sport', importance: 4 },
      { story_id: 4, category: 'sport', importance: 6 },
    ],
    [{ story_id: 1, category: 'sport', is_ai: false }],
  );
  assert.deepEqual(
    others.map((story) => story.story_id),
    [4, 3, 2],
  );
  // The second tries run before the questions for later editions, and the limits are unchanged.
  const { connections } = JSON.parse(read('workflows/templates/02-ai-editor.json'));
  const next = (name) => connections[name].main.flat().map(({ node }) => node);
  assert.deepEqual(next('Save the last texts'), ['Prepare the other questions']);
  assert.ok(next('Any refused stories?').includes('Prepare the second try'));
  assert.deepEqual([settings.ai_edition_cap, settings.ai_daily_cap], [35, 200]);
});

test('5. an original text has no photo caption, and is not shown when nothing is left', () => {
  for (const [raw, clean] of [
    [
      'The word "Breach" is displayed on a screen in this illustration taken on October 2, 2026. — Reuters Velmora faces a wave of attacks: PM.Hacker claims to have data.',
      'Velmora faces a wave of attacks: PM. Hacker claims to have data.',
    ],
    ['Police stand at a road. — AFP/FileFive people were hurt.', 'Five people were hurt.'],
    ['A bus stands in Norhal in this undated image. The bus fell.', 'The bus fell.'],
    ['تصویر بشکریہ: بی بی سی۔معاہدہ طے پا گیا۔', 'معاہدہ طے پا گیا۔'],
    ['—فائل فوٹوکراچی میں بارش ہوئی۔', 'کراچی میں بارش ہوئی۔'],
    ['وزیر داخلہ—فائل فوٹو وزیر داخلہ نے دورہ کیا۔', 'وزیر داخلہ نے دورہ کیا۔'],
    ['فوٹو: فائلوزیر نے بیان دیا۔مزید', 'وزیر نے بیان دیا۔ مزید'],
    // News about pictures and ordinary dashes stay.
    ['اداکارہ نے تصویر سوشل میڈیا پر شیئر کر دی۔', 'اداکارہ نے تصویر سوشل میڈیا پر شیئر کر دی۔'],
    ['The bridge — closed since May — is open.', 'The bridge — closed since May — is open.'],
    ['The U.S. Army left. It took 2.5 hours.', 'The U.S. Army left. It took 2.5 hours.'],
  ])
    assert.equal(withoutCaptions(raw), clean);

  const only = (snippet) =>
    originalVersions([{ story_id: 1, category: 'world', articles: [article(1, { snippet })] }]);
  assert.deepEqual(only('فوٹو: فائلفضائی دفاع کے ترجمان کا...'), [], 'only a cut sentence');
  assert.deepEqual(only('Report 1'), [], 'only the headline again');
  const [other] = originalVersions([
    {
      story_id: 1,
      category: 'world',
      articles: [article(1, { snippet: `${'Officials in the town '.repeat(9)}…` }), article(2)],
    },
  ]);
  assert.equal(other.sources[0].url, 'https://x.example/2', 'another report has text');
});

const finished = (story_id, category, importance, over = {}) => ({
  ...waitingStory(story_id, category, importance),
  version_id: story_id,
  is_ai: true,
  articles: undefined,
  topic: ['national', 'economy', 'security', 'courts'][story_id % 4],
  country: null,
  world_region: null,
  coverage: [{ source_id: `s${story_id}`, name: `S${story_id}`, is_major: true }],
  sources: [{ name: `S${story_id}`, url: `https://x.example/${story_id}` }],
  content_en: { headline: `Story ${story_id}`, what_happened: `Fact ${story_id} was given.` },
  content_ur: null,
  ...over,
});

test('5. at most 3 stories without AI text, the most important ones, and none is empty', () => {
  const plain = [5, 8, 6, 7, 9].map((importance, i) =>
    finished(i + 1, 'world', importance, { is_ai: false }),
  );
  const explained = Array.from({ length: 9 }, (_, i) => finished(i + 20, 'world', 4));
  const empty = finished(50, 'pakistan', 9, {
    is_ai: false,
    content_en: { headline: 'Only a headline', what_happened: '' },
  });
  const options = { settings, nowMs: NOW, slot: '15:00' };
  const { chosen, left_out } = planEdition([...plain, ...explained, empty], options);
  assert.deepEqual(
    chosen
      .filter((story) => !story.is_ai)
      .map((story) => story.importance)
      .sort(),
    [7, 8, 9],
  );
  assert.equal(chosen.filter((story) => story.is_ai).length, 8, 'explained stories fill the rest');
  const why = (story) => left_out.find((item) => item.story === story)?.reason;
  assert.equal(why(plain[0]), 'enough stories without AI text');
  assert.equal(why(empty), 'no text below the headline');
  const email = buildEdition({ stories: [empty, explained[0]], headlines: [], ...options });
  assert.deepEqual(
    email.chosen.map((story) => story.story_id),
    [20],
  );
});

test('6. the place belongs to the event, not to the person who speaks', () => {
  assert.match(prompt, /not the place where somebody only spoke/);
  assert.match(prompt, /"US weighs new strikes in Minab, Iran" is wrong/);
  assert.match(prompt, /"Iran says it is ready for war as US weighs new strikes" is right/);
  assert.match(
    prompt,
    /A place where somebody only spoke does not have to be in the headline or in the text/,
  );
  // The second try is not pushed to write the place of a speech into the text.
  const spoken = { place: { english: 'Ostby, Velmora', urdu: 'اوسٹبی، ویلمورا' } };
  assert.match(
    reasonOf(write(spoken, { isLastTry: false })),
    /If somebody only spoke there, it is not the place/,
  );
  assert.deepEqual(write(spoken).refused, []);
});

test('7. numbers in one text fit together', () => {
  const text = (what_happened, headline = 'Five teams qualify') => ({ headline, what_happened });
  for (const wrong of [
    'Three teams and seven other teams will play in an eight-team event.',
    'Pakistan, New Zealand, Bangladesh and seven other teams will compete in an eight-team qualifier.',
  ])
    assert.match(numbersDoNotFit(text(wrong)) ?? '', /3 and 7 other teams are more than 8/, wrong);
  for (const right of [
    'Pakistan, New Zealand, Bangladesh and five other teams will compete in an eight-team qualifier.',
    'Pakistan and seven other teams play in the event.',
    'Two men and three other people were hurt in a four-day storm.',
  ])
    assert.equal(numbersDoNotFit(text(right)), null, right);
  const en = {
    what_happened: `${EN.what_happened} Three towns and seven other towns are in an eight-town area.`,
  };
  assert.match(reasonOf(write({ en })), /numbers do not fit together/);
  assert.match(prompt, /All numbers in one text must fit together/);
});

test('7. a saved text with numbers that do not fit is not shown', () => {
  const wrong = finished(1, 'sport', 6, {
    content_en: {
      headline: 'Qualifier',
      what_happened:
        'Pakistan, New Zealand, Bangladesh and seven other teams will play in an eight-team qualifier.',
    },
  });
  const { chosen, left_out } = planEdition([wrong, finished(2, 'world', 5)], {
    settings,
    nowMs: NOW,
    slot: '15:00',
  });
  assert.deepEqual(
    chosen.map((story) => story.story_id),
    [2],
  );
  assert.equal(left_out[0].reason, 'numbers in the text do not fit together');
});

test('7. round-ups are left out', () => {
  for (const title of [
    'Crypto News Roundup: Licences, AI Security and Stablecoin Rules',
    'Weekly sports round-up',
    'Morning wrap: markets and oil',
    'خبروں کا خلاصہ',
  ])
    assert.equal(isRoundUp(title), true, title);
  for (const title of [
    'Police round up 30 suspects in Karachi',
    'Bayer settles Roundup weedkiller case',
    'Storm wraps city in snow',
  ])
    assert.equal(isRoundUp(title), false, title);
  const title = 'Crypto News Roundup: Licences and Rules';
  const [sorted] = sortedStories(
    [{ ...article(1, { title }), article_ids: [1], full_article_ids: [1], linked_story_id: null }],
    [
      {
        article_ids: [1],
        existing_story_id: null,
        category: 'technology',
        importance: 6,
        status: 'new',
      },
    ],
  );
  assert.ok(sorted.importance < settings.min_importance);
  // Also a story that was sorted before this rule.
  const old = finished(1, 'technology', 6, { headline: title });
  const { chosen, left_out } = planEdition([old, finished(2, 'world', 5)], {
    settings,
    nowMs: NOW,
    slot: '15:00',
  });
  assert.equal(chosen.length, 1);
  assert.equal(left_out[0].reason, 'only a round-up');
  assert.match(prompt, /round-ups of any kind/);
});
