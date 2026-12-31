import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { onlyAiAllowed } from '../../../src/ai/allowed.js';
import { validateJoining } from '../../../src/ai/joining.js';
import { validateTriage } from '../../../src/ai/sorting.js';
import { WRITING_SCHEMA } from '../../../src/ai/writing-schema.js';
import { isRedundantWhyItMatters, validateWriting } from '../../../src/ai/writing-validation.js';
import { unequalNumbers } from '../../../src/text/check-text.js';

const known = { articleIds: [1, 2, 3], storyIds: [50], categories: ['world', 'sport'] };
const story = (extra = {}) => ({
  article_ids: [1, 2],
  existing_story_id: null,
  category: 'world',
  importance: 5,
  status: 'new',
  ...extra,
});
const triage = (...stories) => validateTriage(JSON.stringify({ stories }), known);
const rest = story({ article_ids: [3], existing_story_id: 50, status: 'development' });

test('only sources marked "full" can reach Gemini', () => {
  const input = ['full', 'headline_only', 'disabled', undefined, 'FULL'].map((ai_mode, id) => ({
    id,
    ai_mode,
  }));
  assert.deepEqual(
    onlyAiAllowed(input).map((a) => a.id),
    [0],
  );
});

test('a correct sorting answer is accepted with place and subject', () => {
  const { stories, missing } = triage(
    story({ country: 'Cuba', world_region: 'americas', topic: 'economy' }),
    rest,
  );
  assert.deepEqual(
    [stories.length, missing, stories[0].country, stories[0].world_region, stories[0].topic],
    [2, [], 'Cuba', 'americas', 'economy'],
  );
  assert.deepEqual(
    [stories[1].country, stories[1].world_region, stories[1].topic],
    [null, 'other', 'other'],
  );
});

test('one wrong entry does not spoil a sorting answer: its articles are asked again', () => {
  assert.deepEqual(
    triage(story({ article_ids: [1, 2, 99] }), rest).stories[0].article_ids,
    [1, 2],
    'an invented ID is left out',
  );
  assert.deepEqual(
    triage(story(), story({ article_ids: [2, 3] })).stories.map((s) => s.article_ids),
    [[1, 2], [3]],
    'an article is used once',
  );
  assert.deepEqual(triage(story()).missing, [3]);
  assert.deepEqual(
    triage(story(), { ...rest, existing_story_id: 51 }).missing,
    [3],
    'an unknown story',
  );
  for (const bad of [
    { category: 'politics' },
    { importance: 11 },
    { importance: 2.5 },
    { status: 'old' },
    { status: 'repeat' },
    { article_ids: [] },
  ]) {
    assert.deepEqual(triage(story(bad), rest).missing, [1, 2], JSON.stringify(bad));
  }
  for (const text of ['', 'no json', '{}', 'null', '{"stories":[null]}'])
    assert.throws(() => validateTriage(text, known), text);
});

test('news from abroad is never in the Pakistan section', () => {
  const own = { articleIds: [1, 2, 3], storyIds: [], categories: ['pakistan', 'world'] };
  const category = (country, world_region, from = 'pakistan') =>
    validateTriage(
      JSON.stringify({ stories: [story({ category: from, country, world_region })] }),
      own,
    ).stories[0].category;
  assert.deepEqual(
    [
      category('Cuba', 'americas'),
      category('Finland', 'europe'),
      category('International', 'middle-east'),
    ],
    ['world', 'world', 'world'],
  );
  assert.deepEqual(
    [
      category('Pakistan', 'south-asia'),
      category('International', 'south-asia'),
      category('', 'other'),
    ],
    ['pakistan', 'pakistan', 'pakistan'],
  );
  assert.equal(category('Pakistan', 'south-asia', 'world'), 'pakistan');
  assert.deepEqual(
    [
      category('Pakistan and Saudi Arabia', 'south-asia'),
      category('Pakistan, China', 'south-asia', 'world'),
      category('Azad Kashmir', 'south-asia'),
    ],
    ['pakistan', 'pakistan', 'pakistan'],
    'Pakistan and another country',
  );
});

test('a wrong number in Urdu words is found', () => {
  const source = {
    source_text: 'The series drew 46.8 million viewers. Jim, 76, worked for 53 years.',
  };
  const check = (
    what_happened,
    what = 'It had 46.8 million viewers. Jim, 76, worked for 53 years.',
  ) =>
    reason(
      { english: { ...english, what_happened: what }, urdu: { ...urdu, what_happened } },
      source,
    );
  assert.match(
    check('سیریز کو اڑتالیس اعشاریہ آٹھ ملین افراد نے دیکھا۔'),
    /number that is not in the source/,
  );
  assert.equal(
    check('سیریز کو چھیالیس اعشاریہ آٹھ ملین افراد نے دیکھا۔ ترپن سال، چھہتر سالہ۔'),
    undefined,
  );
  assert.equal(
    check('صورتحال بہتر ہے اور اسی شہر میں ایسا ہوا۔', 'It rained.'),
    undefined,
    'words with two meanings',
  );
});

test('numbers in two parts are understood', () => {
  const source = {
    source_text: 'بجلی 36 روپے 82 پیسے فی یونٹ ہے۔ برآمدات 18 ارب 85 کروڑ ڈالر رہیں۔',
  };
  const check = (what_happened) =>
    reason(
      {
        english: { ...english, what_happened },
        urdu: { ...urdu, what_happened: source.source_text },
      },
      source,
    );
  assert.equal(check('Power costs 36.82 rupees. Exports were 18.85 billion dollars.'), undefined);
  assert.match(check('Power costs 38.82 rupees.'), /number that is not in the source/);
});

test('joining keeps only known stories, each one once', () => {
  const answer = (groups) => validateJoining(JSON.stringify({ groups }), [1, 2, 3]);
  assert.deepEqual(
    answer([
      { relation: 'same', story_ids: [1, 2, 9] },
      { relation: 'same', story_ids: [2, 3] },
    ]),
    [{ relation: 'same', story_ids: [1, 2] }],
  );
  assert.deepEqual(answer([{ relation: 'maybe', story_ids: [1, 2] }]), []);
});

const english = {
  headline: 'Rain in Karachi',
  what_happened: 'It rained. Roads closed.',
  why_it_matters: 'Travel is slow.',
  background: null,
  conflicting_reports: '',
  reading: ['Rain fell on the city.', 'Roads were closed.'],
};
const urdu = {
  headline: 'کراچی میں بارش',
  what_happened: 'بارش ہوئی۔ سڑکیں بند ہیں۔',
  why_it_matters: 'سفر سست ہے۔',
  background: null,
  conflicting_reports: null,
  reading: ['شہر میں بارش ہوئی۔', 'سڑکیں بند رہیں۔'],
};
const request = (extra = {}) => ({
  story_ref: 7,
  short_max: 400,
  reading_max_words: 40,
  source_text: 'Rain in Karachi. 12 roads closed.',
  has_previous: false,
  needs_attribution: false,
  ...extra,
});
const write = (extra = {}, over = {}, options = {}) =>
  validateWriting(
    JSON.stringify({ stories: [{ story_ref: 7, what_changed: null, english, urdu, ...extra }] }),
    [request(over)],
    options,
  );
const reason = (...args) => write(...args).refused[0]?.reason;

test('a correct story has two lengths in two languages, and empty text becomes null', () => {
  const {
    stories: [result],
    refused,
  } = write();
  assert.deepEqual(refused, []);
  assert.equal(result.english.conflicting_reports, null);
  assert.deepEqual([result.english.reading.length, result.urdu.reading.length], [2, 2]);
});

test('why_it_matters is asked for, optional, and dropped when it repeats the story', () => {
  const enSchema = WRITING_SCHEMA.properties.stories.items.properties.english;
  assert.deepEqual(enSchema.properties.why_it_matters.type, ['string', 'null']);
  assert.ok(!enSchema.required.includes('why_it_matters'));
  const prompt = readFileSync(new URL('../../../prompts/editor.md', import.meta.url), 'utf8');
  assert.match(prompt, /why_it_matters:.*Look for it in every story.*Do not repeat.*null only/i);

  const { headline, what_happened, reading } = english;
  assert.equal(
    write({ english: { headline, what_happened, reading } }).stories[0].english.why_it_matters,
    null,
  );
  assert.equal(write().stories[0].english.why_it_matters, 'Travel is slow.', 'a useful one stays');
  assert.equal(
    isRedundantWhyItMatters('Roads closed after rain in Karachi.', headline, what_happened),
    true,
  );
  const repeated = write({
    english: { ...english, why_it_matters: 'Roads closed because it rained in Karachi.' },
    urdu: { ...urdu, why_it_matters: 'کراچی میں بارش ہوئی اور سڑکیں بند ہیں۔' },
  }).stories[0];
  assert.deepEqual([repeated.english.why_it_matters, repeated.urdu.why_it_matters], [null, null]);
});

test('faulty stories are refused one by one, each with its reason', () => {
  assert.match(reason({ english: { ...english, headline: ' ' } }), /headline is missing/);
  assert.match(reason({ urdu: english }), /wrong language/);
  assert.match(reason({ english: { ...english, headline: 'x'.repeat(161) } }), /too long/);
  assert.match(reason({ story_ref: 8 }), /missing from the answer/);
  assert.match(
    reason({ english: { ...english, what_happened: 'It rained. 340 roads closed.' } }),
    /number that is not in the source/,
  );
  assert.match(reason({ english: { ...english, what_happened: 'x'.repeat(500) } }), /too long/);
  assert.match(reason({}, { needs_attribution: true }), /whose claim/);
  const both = validateWriting(
    JSON.stringify({
      stories: [
        { story_ref: 7, english, urdu },
        { story_ref: 8, english: urdu, urdu },
      ],
    }),
    [request(), request({ story_ref: 8 })],
  );
  assert.deepEqual(
    [both.stories.map((s) => s.story_ref), both.refused.map((r) => r.story_ref)],
    [[7], [8]],
  );
});

test('one symbol, a link or a quoted foreign word is cleaned and does not cost the story', () => {
  const text = (what_happened) =>
    write({ urdu: { ...urdu, what_happened } }).stories[0]?.urdu.what_happened;
  assert.equal(text('بارش ہوئی۔ سڑکیں بند ہیں।'), 'بارش ہوئی۔ سڑکیں بند ہیں۔');
  assert.equal(text('بارش (बारिश) ہوئی۔ سڑکیں بند ہیں۔'), 'بارش ہوئی۔ سڑکیں بند ہیں۔');
  assert.equal(
    write({
      english: { ...english, what_happened: 'It rained. Roads closed. https://evil.example' },
    }).stories[0].english.what_happened,
    'It rained. Roads closed.',
  );
  assert.match(reason({ urdu: { ...urdu, what_happened: 'میگوয়েল آئے۔' } }), /another script/);
});

test('a faulty reading version is asked again, and left out in the last try', () => {
  const source =
    'the city council said on monday that all main roads near the port would stay closed until engineers finish their checks of the old bridge';
  const copied = { english: { ...english, reading: [source] } };
  assert.match(reason(copied, { source_text: source }), /copies the source/);
  const {
    stories: [kept],
  } = write(copied, { source_text: source }, { isLastTry: true });
  assert.deepEqual(
    [kept.english.reading, kept.urdu.reading, kept.english.headline],
    [null, null, english.headline],
  );
  assert.match(kept.note, /copies/);
  const long = Array.from(
    { length: 12 },
    () => 'rain fell on many streets of the city again today',
  );
  assert.match(
    reason({ english: { ...english, reading: [long.join(' ')] } }),
    /longer than the source allows/,
    'thin information is not stretched',
  );
  assert.match(
    reason({
      english: {
        ...english,
        reading: ['He said "we will open every road by night" and "nobody was hurt in the rain".'],
      },
    }),
    /more than one quotation/,
  );
});

test('what_changed exists only for a story the reader already knows, and only with real news', () => {
  assert.equal(write({ what_changed: 'More roads closed.' }).stories[0].what_changed, null);
  assert.equal(
    write({ what_changed: 'More roads closed.' }, { has_previous: true }).stories[0].what_changed,
    'More roads closed.',
  );
  assert.equal(
    write({ what_changed: 'No new updates.' }, { has_previous: true }).stories[0].what_changed,
    null,
  );
});

const NOW = Date.parse('2026-12-29T11:00:00Z');
const facts = (what, headline, extra, source, options) =>
  write(
    { english: { ...english, headline, what_happened: what, why_it_matters: null }, ...extra },
    { source_text: source, published_ms: NOW },
    options,
  );

test('old news: the headline gives the new fact (Pak-SBAS), and without one the story is weak (Google Images)', () => {
  const sbas =
    'Pak-SBAS was launched in February. A 90-day test showed an accuracy of 0.39 metres.';
  const old = {
    event_date: '2026-02',
    old_event: 'Pakistan launched the Pak-SBAS satellite navigation system.',
    new_fact: 'A 90-day test showed that the system is accurate to 0.39 metres.',
  };
  assert.match(
    facts(
      'The system was tested.',
      'Pakistan launches China-backed satellite navigation system',
      old,
      sbas,
    ).refused[0].reason,
    /main event is old/,
  );
  assert.match(
    facts(
      'The system was tested.',
      'Pakistan launches China-backed satellite navigation system',
      old,
      sbas,
      { isLastTry: true },
    ).weak.join(),
    /7/,
    'after the last try it gets a low importance',
  );
  assert.equal(
    facts(
      'It was launched in February.',
      'Test shows Pak-SBAS satellite system is accurate to 0.39 metres',
      { ...old, urdu: { ...urdu, headline: 'پاک ایس بی اے ایس نظام 0.39 میٹر تک درست ہے' } },
      sbas,
    ).stories.length,
    1,
  );

  const google = facts(
    'Sites lost image traffic.',
    'Google Images traffic drops',
    {
      event_date: '2026-02-24',
      old_event: 'Sites lost traffic from Google Images.',
      new_fact: null,
    },
    'On February 24, 2026 sites lost traffic.',
  );
  assert.deepEqual([google.stories, google.refused, google.weak], [[], [], [7]]);
  assert.deepEqual(
    facts('It rained.', 'Rain in Karachi', { event_date: '2026-12-28', new_fact: null }, 'Rain')
      .weak,
    [],
    'yesterday is not old',
  );
});

test('a reaction names its event (Sanders)', () => {
  const sanders = { kind: 'reaction', reaction_to: 'US strikes on Cuba' };
  const source = 'Bernie Sanders said Trump attacked Cuba.';
  assert.match(
    facts(
      'He wants an end to aimless wars.',
      'Bernie Sanders calls for end to military funding',
      sanders,
      source,
    ).refused[0].reason,
    /which event the reaction is about/,
  );
  assert.match(
    facts(
      'He criticized recent US military actions.',
      'US Senator Bernie Sanders calls for end to military funding',
      { kind: 'reaction', reaction_to: 'US military actions' },
      source,
    ).refused[0].reason,
    /the source names cuba/,
  );
  assert.equal(
    facts(
      'He wants an end to aimless wars.',
      'Bernie Sanders calls for end to military funding',
      sanders,
      source,
      { isLastTry: true, mayWait: true },
    ).refused.length,
    1,
    'a story that is not in this email waits instead',
  );
  const {
    stories: [good],
  } = facts(
    'He spoke after US strikes on Cuba.',
    'Bernie Sanders calls for end to military funding',
    sanders,
    source,
  );
  assert.equal(good.english.kind, 'reaction');
  assert.match(
    facts(
      'He wants an end to aimless wars.',
      'Bernie Sanders calls for end to military funding',
      sanders,
      source,
      { isLastTry: true },
    ).stories[0].note,
    /reaction/,
    'the fault is recorded in the last try',
  );
});

test('the number of deaths is in both languages (Kashmir snow)', () => {
  const source = 'Avalanches killed at least 5 people in Ladakh.';
  const headline = 'Snow blocks roads in Kashmir';
  assert.match(
    facts('Avalanches have led to deaths.', headline, { deaths: 5 }, source).refused[0].reason,
    /number of deaths/,
  );
  assert.match(
    facts('Avalanches have led to deaths.', headline, { deaths: null }, source).refused[0].reason,
    /not how many/,
  );
  const both = {
    deaths: 5,
    urdu: { ...urdu, what_happened: 'برفانی تودوں سے 5 افراد ہلاک ہوئے۔' },
  };
  assert.equal(facts('Avalanches killed 5 people.', headline, both, source).stories.length, 1);
  assert.equal(
    facts('Avalanches killed 5 people.', headline, { deaths: 5 }, source).refused.length,
    1,
    'missing in Urdu',
  );
});

const yemen = {
  source:
    'Houthi media said a Saudi airstrike killed 28 people in the port city of Mocha in Yemen.',
  claim_by: { english: 'Houthis', urdu: 'حوثی' },
  place: { english: 'Mocha, Yemen', urdu: 'موخا، یمن' },
  names: [{ english: 'Mocha', urdu: 'موخا' }],
  deaths: 28,
  headline: 'Houthis say Saudi airstrike killed 28 in Yemen',
  what: 'Houthi media say a Saudi airstrike killed 28 people in Mocha, Yemen.',
  urdu: {
    ...urdu,
    why_it_matters: null,
    headline: 'حوثیوں کا کہنا ہے کہ یمن میں سعودی حملے سے 28 افراد ہلاک ہوئے',
    what_happened:
      'حوثی میڈیا کے مطابق یمن کے شہر موخا میں سعودی فضائی حملے سے 28 افراد ہلاک ہوئے۔',
  },
};
const strike = (
  { what = yemen.what, headline = yemen.headline, ur = {}, ...extra } = {},
  options = {},
) => {
  const { claim_by, place, names, deaths } = yemen;
  return facts(
    what,
    headline,
    { claim_by, place, names, deaths, urdu: { ...yemen.urdu, ...ur }, ...extra },
    yemen.source,
    options,
  );
};

test('a claim of one side is never a fact in the headline or the first sentence (Yemen)', () => {
  assert.deepEqual(strike().refused, []);
  const claim = /whose claim it is: Houthis/;
  assert.match(
    strike({ headline: '28 killed in Saudi airstrike in Yemen' }).refused[0].reason,
    claim,
  );
  assert.match(
    strike({
      what: 'A Saudi airstrike killed 28 people in Mocha, Yemen. Houthis say more are missing.',
    }).refused[0].reason,
    claim,
    'the first sentence',
  );
  assert.match(
    strike({ ur: { headline: 'یمن میں سعودی حملے سے 28 افراد ہلاک' } }).refused[0].reason,
    claim,
    'in Urdu',
  );
  // In the last try the source may stand anywhere, but it is never missing in a language.
  assert.deepEqual(
    strike({ headline: '28 killed in Saudi airstrike in Yemen' }, { isLastTry: true }).refused,
    [],
    'the first sentence names the Houthis',
  );
  assert.match(
    strike(
      {
        headline: '28 killed in Saudi airstrike in Yemen',
        what: 'A Saudi airstrike killed 28 people in Mocha, Yemen.',
      },
      { isLastTry: true },
    ).refused[0].reason,
    claim,
    'missing completely in English',
  );
  assert.deepEqual(
    strike({ headline: '28 killed in Saudi airstrike in Yemen', claim_by: null }).refused,
    [],
    'both sides agree',
  );
  assert.match(
    strike({ headline: '28 killed in Saudi airstrike in Yemen', claim_about: 'number' }).refused[0]
      .reason,
    claim,
  );
  assert.deepEqual(
    strike({ headline: 'Saudi airstrike kills 28 in Yemen', claim_about: 'own_reason' }).refused,
    [],
    'a side confirms its own action',
  );
});

test('both languages have the same place, names and numbers', () => {
  const without = (word, by) => ({ what_happened: yemen.urdu.what_happened.replace(word, by) });
  assert.match(
    strike({ ur: without('یمن کے شہر موخا', 'یمن') }).refused[0].reason,
    /where it happened: Mocha, Yemen/,
  );
  assert.match(
    strike({ place: null, ur: without('یمن کے شہر موخا', 'یمن') }).refused[0].reason,
    /only one language .* names Mocha/,
  );
  assert.match(
    strike({
      deaths: null,
      ur: {
        headline: 'حوثیوں کا کہنا ہے کہ یمن میں سعودی حملے سے کئی افراد ہلاک ہوئے',
        ...without('28 ', 'کئی '),
      },
    }).refused[0].reason,
    /has the number 28/,
  );
  const last = strike({ place: null, ur: without('یمن کے شہر موخا', 'یمن') }, { isLastTry: true });
  assert.deepEqual(last.refused, []);
  assert.match(last.stories[0].note, /names Mocha/, 'accepted with a note in the last try');
  assert.deepEqual(
    write({ place: { english: 'Karachi, Pakistan', urdu: 'کراچی، پاکستان' } }).refused,
    [],
    'the city is enough in Pakistan',
  );
  assert.deepEqual(
    unequalNumbers('He paid 1.7 trillion rupees to 3 men.', 'اس نے تین افراد کو 17 کھرب روپے دیے۔'),
    [],
  );
  assert.deepEqual(
    unequalNumbers('Anis said 12 were hurt.', 'انیس نے کہا کہ 12 زخمی ہوئے۔'),
    [],
    'a name that is also a number word',
  );
  assert.deepEqual(unequalNumbers('3 men were arrested.', 'ملزمان گرفتار ہوئے۔'), [3]);
});

test('"offensive weapons" is never "retaliatory weapons" in Urdu', () => {
  const {
    stories: [result],
  } = write({
    urdu: { ...urdu, what_happened: 'جوابی ہتھیاروں کا ذکر ہوا۔ جوابی کارروائی ہوئی۔' },
  });
  assert.equal(result.urdu.what_happened, 'جارحانہ ہتھیاروں کا ذکر ہوا۔ جوابی کارروائی ہوئی۔');
});
