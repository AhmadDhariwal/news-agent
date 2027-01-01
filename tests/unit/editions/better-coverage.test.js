// The rules of December 31: sport and entertainment age, the first story, headlines, "Why it
// matters", "Reports differ" and the same facts in both languages.
// All texts are invented.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { overstatedHeadline, unexplainedInWhy } from '../../../src/ai/writing-facts.js';
import { validateWriting } from '../../../src/ai/writing-validation.js';
import { planEdition } from '../../../src/editions/edition-plan.js';
import { isMajorLoss, isTradeOrPolicy, maxPublishedAgeHours } from '../../../src/editions/rank.js';
import { originalVersions } from '../../../src/editions/texts.js';
import { unequalDates } from '../../../src/text/dates.js';

const NOW = Date.parse('2026-12-31T10:00:00Z');
const HOUR = 3600000;
const settings = JSON.parse(
  readFileSync(new URL('../../../config/settings.json', import.meta.url), 'utf8'),
);
let nextId = 500;
const story = (category, headline, over = {}) => {
  const story_id = (nextId += 1);
  return {
    story_id,
    category,
    importance: 6,
    is_ai: true,
    published_ms: NOW - HOUR,
    country: `Land ${story_id}`,
    world_region: 'europe',
    topic: 'national',
    content_en: { headline, what_happened: `${headline}, officials said on Monday.` },
    content_ur: null,
    ...over,
  };
};
const plan = (stories, over = {}) =>
  planEdition(stories, { settings: { ...settings, ...over }, nowMs: NOW, slot: '15:00' });
const ids = (list) => list.map((item) => item.story_id);
const reasonOf = (result, item) => result.left_out.find(({ story: s }) => s === item)?.reason;

test('3. sport and entertainment may be 16 hours old when they were never sent', () => {
  assert.deepEqual(settings.unsent_max_age_hours, { sport: 16, entertainment: 16 });
  const lead = story('pakistan', 'Senate passes river water bill', { importance: 8 });
  const sport = story('sport', 'Lahore Lions win the cup final', { published_ms: NOW - 12 * HOUR });
  const show = story('entertainment', 'Old radio plays return to the stage', {
    published_ms: NOW - 15 * HOUR,
  });
  const world = story('world', 'Harbour reopens in Velmora', { published_ms: NOW - 12 * HOUR });
  const late = story('sport', 'Quetta team reaches semi-final', { published_ms: NOW - 17 * HOUR });
  const sent = story('sport', 'Karachi club signs a new coach', {
    published_ms: NOW - 12 * HOUR,
    was_sent: true,
    what_changed: 'The coach starts on Friday.',
  });
  const result = plan([lead, sport, show, world, late, sent]);
  assert.deepEqual(ids(result.chosen), ids([lead, sport, show]));
  for (const old of [world, late, sent]) assert.equal(reasonOf(result, old), 'too old');

  // The other sections and editions stay as they were.
  assert.equal(
    maxPublishedAgeHours('15:00', 6, settings, { category: 'world', wasSent: false }),
    8,
  );
  assert.equal(
    maxPublishedAgeHours('10:00', 6, settings, { category: 'sport', wasSent: false }),
    18,
  );
  assert.equal(maxPublishedAgeHours('15:00', 6, settings, { category: 'sport', wasSent: true }), 8);
  assert.equal(
    maxPublishedAgeHours('15:00', 9, settings, { category: 'sport', wasSent: false }),
    24,
  );
  // The limit is a setting.
  const shorter = plan([lead, sport], { unsent_max_age_hours: { sport: 10 } });
  assert.equal(reasonOf(shorter, sport), 'too old');
});

test('4. an avalanche with 60 feared dead leads before a ban on Chinese cars', () => {
  const avalanche = story('pakistan', 'Avalanche buries village in Neelum valley, 60 feared dead', {
    importance: 8,
    published_ms: NOW - 3 * HOUR,
  });
  const ban = story('pakistan', 'Government bans import of Chinese cars', {
    importance: 8,
    published_ms: NOW - HOUR,
  });
  assert.ok(isMajorLoss(avalanche) && !isTradeOrPolicy(avalanche));
  assert.ok(isTradeOrPolicy(ban) && !isMajorLoss(ban));
  assert.equal(plan([ban, avalanche]).chosen[0], avalanche);
  // The same in Urdu.
  const urdu = (headline, over) =>
    story('world', null, {
      content_en: null,
      content_ur: { headline, what_happened: `${headline}۔` },
      ...over,
    });
  const urduAvalanche = urdu('وادی نیلم میں برفانی تودہ گرنے سے 60 افراد کے ہلاک ہونے کا خدشہ', {
    importance: 7,
    published_ms: NOW - 4 * HOUR,
  });
  const urduBan = urdu('حکومت نے چینی گاڑیوں کی درآمد پر پابندی لگا دی', { importance: 8 });
  assert.equal(plan([urduBan, urduAvalanche]).chosen[0], urduAvalanche);

  // Not of similar importance, or not many deaths: the ban stays first.
  const smaller = story('pakistan', 'Avalanche buries village in Neelum valley, 60 feared dead', {
    importance: 6,
  });
  assert.equal(plan([ban, smaller]).chosen[0], ban);
  const crash = story('pakistan', 'Car crash on the motorway kills 2', { importance: 8 });
  assert.ok(!isMajorLoss(crash));
  assert.equal(plan([ban, crash]).chosen[0], ban);
  // A more important story that is not about trade or rules keeps its place. With the same
  // importance many deaths come first (entry 117).
  const vote = story('pakistan', 'Parliament elects new speaker', { importance: 9 });
  assert.equal(plan([vote, avalanche]).chosen[0], vote);
  assert.equal(plan([{ ...vote, importance: 8 }, avalanche]).chosen[0], avalanche);
  // A disaster without harm to people is not a major loss.
  assert.ok(!isMajorLoss(story('world', 'Flood warning issued for river towns')));
  assert.ok(isMajorLoss(story('world', 'Earthquake traps miners in Velmora')));
  assert.ok(isMajorLoss(story('world', 'Dozens killed as storm hits coast')));

  // Years, dates, ages, relief offices for past floods and metaphors are not major losses.
  for (const text of [
    'The attack in 2019 that killed two people led to a long trial',
    'He was born in 1935 and died on Tuesday',
    'In 2025 he died at home',
    'PM opens flood relief office. The office helps families displaced by floods last year',
    'Flood of cheap imports destroys local shops',
    '82-year-old singer died on Tuesday',
    'Gunman kills 45-year-old shopkeeper',
    'He died on 24 March at home',
  ]) {
    assert.equal(isMajorLoss(story('pakistan', text)), false, text);
  }
  assert.equal(
    isMajorLoss(
      story('pakistan', 'PM opens flood relief office', {
        content_en: {
          headline: 'PM opens flood relief office',
          what_happened: 'The office helps families displaced by floods last year.',
        },
      }),
    ),
    false,
  );
  for (const text of [
    '60 feared dead after avalanche in Kashmir',
    'Earthquake kills 14 in Turkey',
  ]) {
    assert.equal(isMajorLoss(story('world', text)), true, text);
  }
});

// One written story, as Gemini gives it. The source has every number of the texts.
const SOURCE =
  'The Velmora media authority cut access to the video app Tikla for two hours on Friday, 30 December. ' +
  'Access was restored in the evening. About 4 million people use the app. ' +
  'Officials said 12 accounts were checked. Another report put the outage at three hours.';
const english = {
  headline: 'Velmora briefly cuts access to video app Tikla',
  what_happened:
    'The Velmora media authority cut access to the video app Tikla for two hours on Friday, 30 December. Access was restored in the evening.',
  why_it_matters: 'About 4 million people in Velmora use the app every day.',
  conflicting_reports: null,
  reading: ['The authority checked 12 accounts before access was restored.'],
};
const urdu = {
  headline: 'ویلمورا نے ویڈیو ایپ ٹکلا تک رسائی عارضی طور پر بند کر دی',
  what_happened:
    'ویلمورا کی میڈیا اتھارٹی نے جمعہ کو 30 دسمبر کو ویڈیو ایپ ٹکلا تک رسائی دو گھنٹے کے لیے بند کی۔ شام کو رسائی بحال کر دی گئی۔',
  why_it_matters: 'ویلمورا میں تقریباً 4 ملین لوگ یہ ایپ استعمال کرتے ہیں۔',
  conflicting_reports: null,
  reading: ['اتھارٹی نے رسائی بحال ہونے سے پہلے 12 اکاؤنٹس کی جانچ کی۔'],
};
const names = [
  { english: 'Velmora', urdu: 'ویلمورا' },
  { english: 'Tikla', urdu: 'ٹکلا' },
];
const write = (change = {}, options = {}, requestOver = {}) => {
  const { en = {}, ur = {}, ...extra } = change;
  return validateWriting(
    JSON.stringify({
      stories: [
        {
          story_ref: 9,
          what_changed: null,
          kind: 'event',
          names,
          english: { ...english, ...en },
          urdu: { ...urdu, ...ur },
          ...extra,
        },
      ],
    }),
    [
      {
        story_ref: 9,
        short_max: 600,
        reading_max_words: 60,
        source_text: SOURCE,
        articles: [{ id: 1, source: 'S1', language: 'en', title: 'Tikla', text: SOURCE }],
        has_previous: false,
        needs_attribution: false,
        published_ms: NOW,
        ...requestOver,
      },
    ],
    options,
  );
};
const reason = (result) => result.refused[0]?.reason ?? '';

test('the invented story itself is accepted with all its parts', () => {
  const { stories, refused } = write();
  assert.deepEqual(refused, []);
  assert.equal(stories[0].english.why_it_matters, english.why_it_matters);
});

test('5. a headline is never stronger than the text', () => {
  for (const isLastTry of [false, true]) {
    assert.match(
      reason(write({ en: { headline: 'Velmora blocks video app Tikla' } }, { isLastTry })),
      /headline is stronger than the text/,
      `English, last try: ${isLastTry}`,
    );
    assert.match(
      reason(
        write({ ur: { headline: 'ویلمورا نے ویڈیو ایپ ٹکلا کو بلاک کر دیا' } }, { isLastTry }),
      ),
      /headline is stronger than the text/,
      `Urdu, last try: ${isLastTry}`,
    );
  }
  assert.deepEqual(
    write({ en: { headline: 'Velmora cuts access to video app Tikla for two hours' } }).refused,
    [],
  );
  // A lasting ban may say "bans".
  assert.deepEqual(
    write({
      en: {
        headline: 'Velmora bans video app Tikla',
        what_happened:
          'The Velmora media authority banned the video app Tikla on Friday, 30 December.',
        reading: ['The authority checked 12 accounts.'],
      },
      ur: {
        headline: 'ویلمورا نے ویڈیو ایپ ٹکلا پر پابندی لگا دی',
        what_happened:
          'ویلمورا کی میڈیا اتھارٹی نے جمعہ کو 30 دسمبر کو ویڈیو ایپ ٹکلا پر پابندی لگا دی۔',
        reading: ['اتھارٹی نے 12 اکاؤنٹس کی جانچ کی۔'],
      },
    }).refused,
    [],
  );

  // The short time must belong to the same action as the headline, and an occasion in the
  // headline (such as New Year's Eve) already qualifies a 24-hour ban.
  assert.equal(
    overstatedHeadline(
      {
        headline: 'Punjab suspends five officers after clash',
        what_happened: 'Five officers were suspended. The road was reopened on Tuesday.',
      },
      { headline: '', what_happened: '' },
    ),
    null,
  );
  assert.equal(
    overstatedHeadline(
      {
        headline: "Sindh bans pillion riding on New Year's Eve",
        what_happened: 'The ban applies for 24 hours in Karachi.',
      },
      { headline: '', what_happened: '' },
    ),
    null,
  );
  assert.match(
    overstatedHeadline(
      {
        headline: 'Elon Musk blocks Anthropic AI',
        what_happened: 'Access was cut briefly and is back.',
      },
      { headline: '', what_happened: '' },
      { onlyClear: true },
    ) ?? '',
    /headline is stronger than the text/,
  );
  // Same three examples through validateWriting, including last try.
  const unrelatedAction = {
    names: [{ english: 'Punjab', urdu: 'پنجاب' }],
    en: {
      headline: 'Punjab suspends five officers after clash',
      what_happened: 'Five officers were suspended on Friday, 30 December. The road was reopened.',
      why_it_matters: null,
      reading: ['Officials opened an inquiry into the clash.'],
    },
    ur: {
      headline: 'پنجاب نے جھڑپ کے بعد پانچ افسران کو معطل کر دیا',
      what_happened: 'جمعہ کو 30 دسمبر کو پانچ افسران کو معطل کیا گیا۔ سڑک دوبارہ کھول دی گئی۔',
      why_it_matters: null,
      reading: ['حکام نے جھڑپ کی تحقیقات شروع کر دیں۔'],
    },
  };
  assert.deepEqual(
    write(
      unrelatedAction,
      {},
      { source_text: 'Five officers were suspended in Punjab on 30 December.' },
    ).refused,
    [],
  );
  const eveBan = {
    names: [{ english: 'Sindh', urdu: 'سندھ' }],
    en: {
      headline: "Sindh bans pillion riding on New Year's Eve",
      what_happened: 'The ban applies for 24 hours in Karachi on Friday, 30 December.',
      why_it_matters: null,
      reading: ['Police announced the restriction in Karachi.'],
    },
    ur: {
      headline: 'سندھ میں نئے سال کے موقع پر ڈبل سواری پر پابندی',
      what_happened: 'کراچی میں جمعہ کو 30 دسمبر کو پابندی 24 گھنٹے کے لیے نافذ ہوگی۔',
      why_it_matters: null,
      reading: ['پولیس نے کراچی میں پابندی کا اعلان کیا۔'],
    },
  };
  assert.deepEqual(
    write(eveBan, {}, { source_text: 'Sindh imposed a 24 hour pillion riding ban on 30 December.' })
      .refused,
    [],
  );
  const muskBlock = {
    names: [{ english: 'Anthropic', urdu: 'انتھروپک' }],
    en: {
      headline: 'Elon Musk blocks Anthropic AI',
      what_happened: 'Access was cut briefly on Friday, 30 December and is back.',
      why_it_matters: null,
      reading: ['Users can reach Anthropic again.'],
    },
    ur: {
      headline: 'ایلون مسک نے انتھروپک اے آئی کو بلاک کر دیا',
      what_happened: 'جمعہ کو 30 دسمبر کو رسائی کچھ دیر کے لیے بند کی گئی اور اب بحال ہے۔',
      why_it_matters: null,
      reading: ['صارفین دوبارہ انتھروپک تک رسائی حاصل کر سکتے ہیں۔'],
    },
  };
  for (const isLastTry of [false, true]) {
    assert.match(
      reason(
        write(
          muskBlock,
          { isLastTry },
          { source_text: 'Anthropic access was cut briefly on 30 December.' },
        ),
      ),
      /headline is stronger than the text/,
    );
  }
  // In the last try, a softer case ("temporarily" without being back) becomes a note rather than
  // falling back to original text.
  const soft = {
    en: {
      headline: 'Velmora suspends video app Tikla',
      what_happened:
        'The Velmora media authority temporarily suspended Tikla on Friday, 30 December.',
      reading: ['The authority checked 12 accounts.'],
    },
    ur: {
      headline: 'ویلمورا نے ویڈیو ایپ ٹکلا کو معطل کر دیا',
      what_happened:
        'ویلمورا کی میڈیا اتھارٹی نے جمعہ کو 30 دسمبر کو ویڈیو ایپ ٹکلا کو عارضی طور پر معطل کر دیا۔',
      reading: ['اتھارٹی نے 12 اکاؤنٹس کی جانچ کی۔'],
    },
  };
  assert.match(reason(write(soft, { isLastTry: false })), /headline is stronger than the text/);
  const softLast = write(soft, { isLastTry: true });
  assert.deepEqual(softLast.refused, []);
  assert.match(softLast.stories[0].note ?? '', /headline is stronger than the text/);
});

test('5. "Why it matters" names only what the story or source explains', () => {
  const left = (en, extra = {}, requestOver = {}) =>
    write({ en: { why_it_matters: en }, ...extra }, {}, requestOver).stories[0];
  for (const why of [
    'The IMF wants Velmora to keep the internet open.',
    'Lawmakers in the Senate want to question the authority.',
    'It could hurt relations between Velmora and Norland.',
  ]) {
    const { english: en, urdu: ur } = left(why);
    assert.equal(en.why_it_matters, null, why);
    assert.equal(ur.why_it_matters, null, `${why}: Urdu goes with it`);
  }
  assert.equal(
    write({ ur: { why_it_matters: 'اس سے ناروے کے ساتھ تعلقات خراب ہو سکتے ہیں۔' } }).stories[0]
      .english.why_it_matters,
    null,
    'a country that only the Urdu sentence has',
  );
  assert.equal(
    write({ ur: { why_it_matters: 'تقریباً 250 ملین لوگ متاثر ہوں گے۔' } }).stories[0].english
      .why_it_matters,
    null,
    'the Urdu sentence was left out for a number that is not in the source, so the English one goes too',
  );
  // Pakistan is allowed when the story is in the Pakistan section or its place is in Pakistan.
  const dikWhy = 'The attacks add to security problems for police across Pakistan.';
  assert.equal(
    unexplainedInWhy({
      headline: '5 police officers killed in Dera Ismail Khan',
      what_happened: 'Gunmen attacked a police van in Dera Ismail Khan on Tuesday.',
      why_it_matters: dikWhy,
    }),
    null,
    'place in Pakistan allows Pakistan in Why it matters',
  );
  assert.equal(
    unexplainedInWhy(
      {
        headline: 'Fuel prices rise by Rs 5',
        what_happened: 'The government raised petrol prices on Tuesday.',
        why_it_matters: 'Higher fuel prices raise living costs across Pakistan.',
      },
      { section: 'pakistan' },
    ),
    null,
    'Pakistan section allows Pakistan in Why it matters',
  );
  assert.equal(
    unexplainedInWhy(
      {
        headline: 'Factory fire closes plant in Osaka',
        what_happened: 'A fire closed a parts plant in Osaka on Tuesday.',
        why_it_matters: 'It disrupts car production across Japan.',
      },
      { place: 'Osaka, Japan' },
    ),
    null,
    'country of the story place is allowed',
  );
  // A country, person or organisation present in the source text is allowed too.
  assert.equal(
    left(
      'The IMF wants Velmora to keep the internet open.',
      {},
      { source_text: `${SOURCE} The IMF urged Velmora to keep services online.` },
    ).english.why_it_matters,
    'The IMF wants Velmora to keep the internet open.',
  );
  assert.equal(
    write(
      {
        section: 'pakistan',
        place: { english: 'Dera Ismail Khan', urdu: 'ڈیرہ اسماعیل خان' },
        names: [{ english: 'Dera Ismail Khan', urdu: 'ڈیرہ اسماعیل خان' }],
        en: {
          headline: '5 police officers killed in Dera Ismail Khan',
          what_happened:
            'Gunmen killed 5 police officers in Dera Ismail Khan on Friday, 30 December.',
          why_it_matters: dikWhy,
          reading: ['Police searched the area after the attack.'],
        },
        ur: {
          headline: 'ڈیرہ اسماعیل خان میں 5 پولیس اہلکار جاں بحق',
          what_happened:
            'مسلح افراد نے جمعہ کو 30 دسمبر کو ڈیرہ اسماعیل خان میں 5 پولیس اہلکاروں کو قتل کر دیا۔',
          why_it_matters: 'حملوں سے پاکستان بھر میں پولیس کے لیے سکیورٹی مسائل بڑھ گئے ہیں۔',
          reading: ['پولیس نے حملے کے بعد علاقے میں سرچ آپریشن کیا۔'],
        },
      },
      {},
      {
        category: 'pakistan',
        source_text: '5 police officers killed in Dera Ismail Khan on Friday, 30 December.',
      },
    ).stories[0].english.why_it_matters,
    dikWhy,
  );
});

test('5. "Reports differ" is only for other facts about the same event', () => {
  const differ = (en, ur) =>
    write({ en: { conflicting_reports: en }, ur: { conflicting_reports: ur } }).stories[0];
  const same = differ(
    'Another report put the outage at three hours.',
    'ایک اور رپورٹ کے مطابق رسائی تین گھنٹے بند رہی۔',
  );
  assert.equal(same.english.conflicting_reports, 'Another report put the outage at three hours.');
  for (const [en, ur] of [
    [
      'A court in Norland fined a bank on Monday.',
      'نارلینڈ کی عدالت نے پیر کو ایک بینک کو جرمانہ کیا۔',
    ],
    ['The app has 4 million users.', 'ایپ کے 4 ملین صارفین ہیں۔'],
  ]) {
    const other = differ(en, ur);
    assert.equal(other.english.conflicting_reports, null, en);
    assert.equal(other.urdu.conflicting_reports, null, ur);
  }
});

test('9. names, places, dates, numbers and claims are the same in English and Urdu', () => {
  const cases = [
    [
      'a name in one language',
      {
        ur: {
          headline: 'ویلمورا نے ویڈیو ایپ تک رسائی عارضی طور پر بند کر دی',
          what_happened: urdu.what_happened.replaceAll('ٹکلا', ''),
        },
      },
      /only one language .* names Tikla/,
    ],
    [
      'a place in one language',
      {
        place: { english: 'Velmora', urdu: 'ویلمورا' },
        ur: {
          headline: 'ویڈیو ایپ ٹکلا تک رسائی عارضی طور پر بند',
          what_happened:
            'میڈیا اتھارٹی نے جمعہ کو 30 دسمبر کو ویڈیو ایپ ٹکلا تک رسائی دو گھنٹے کے لیے بند کی۔ شام کو رسائی بحال کر دی گئی۔',
        },
      },
      /where it happened: Velmora/,
    ],
    [
      'another day',
      { ur: { what_happened: urdu.what_happened.replace('جمعہ کو', 'بدھ کو') } },
      /different dates: Friday and Wednesday/,
    ],
    [
      'another month',
      { ur: { what_happened: urdu.what_happened.replace('دسمبر', 'نومبر') } },
      /different dates: December and November/,
      { source_text: `${SOURCE} The app was first stopped on 30 November.` },
    ],
    [
      'a number in one language',
      { ur: { what_happened: urdu.what_happened.replace('30 دسمبر کو ', 'دسمبر کو ') } },
      /has the number 30/,
    ],
  ];
  for (const [name, change, expected, request] of cases) {
    const first = write(change, { isLastTry: false }, request);
    assert.deepEqual(first.stories, [], name);
    assert.match(reason(first), expected, name);
    const last = write(change, { isLastTry: true }, request);
    if (/different/.test(String(expected))) {
      assert.match(reason(last), expected, `${name}, last try: a contradiction stays refused`);
    } else {
      assert.deepEqual(last.refused, [], `${name}, last try`);
      assert.match(last.stories[0].note, expected, `${name}, last try: a note`);
    }
  }

  // A date given by only one language is refused on the first try, and becomes a note on the last
  // try instead of falling back to original text.
  const oneDate = { ur: { what_happened: urdu.what_happened.replace('جمعہ کو ', '') } };
  assert.match(
    reason(write(oneDate, { isLastTry: false })),
    /only one language .* gives the date Friday/,
  );
  const oneDateLast = write(oneDate, { isLastTry: true });
  assert.deepEqual(oneDateLast.refused, []);
  assert.match(oneDateLast.stories[0].note ?? '', /only one language .* gives the date Friday/);
  assert.match(
    reason(write(oneDate, { isLastTry: true, mayWait: true })),
    /only one language .* gives the date Friday/,
  );

  // Whose claim it is, in both languages, also in the last try.
  const claim = {
    claim_by: { english: 'Velmora police', urdu: 'ویلمورا پولیس' },
    claim_about: 'number',
    en: {
      headline: 'Velmora police say 12 accounts were checked',
      what_happened:
        'Velmora police say 12 accounts of the app Tikla were checked on Friday, 30 December.',
      why_it_matters: null,
    },
    ur: {
      headline: 'ویلمورا میں ایپ ٹکلا کے 12 اکاؤنٹس کی جانچ',
      what_happened: 'جمعہ کو 30 دسمبر کو ویلمورا میں ایپ ٹکلا کے 12 اکاؤنٹس کی جانچ کی گئی۔',
      why_it_matters: null,
    },
  };
  for (const isLastTry of [false, true])
    assert.match(reason(write(claim, { isLastTry })), /whose claim it is: Velmora police/);

  // A text that cannot be made reliable shows the original text of one report.
  const [fallback] = originalVersions([
    {
      story_id: 9,
      category: 'world',
      articles: [
        {
          ai_mode: 'full',
          source_name: 'S1',
          url: 'https://x.example/1',
          language: 'en',
          title: 'Velmora cuts access to Tikla for two hours',
          snippet: SOURCE,
          published_ms: NOW,
        },
      ],
    },
  ]);
  assert.deepEqual(
    [fallback.is_ai, fallback.content_ur, fallback.content_en.headline],
    [false, null, 'Velmora cuts access to Tikla for two hours'],
  );
});

test('9. a week, a saint and the verb "may" are not dates', () => {
  assert.equal(unequalDates('The talks went on for a week.', 'بات چیت گزشتہ ہفتے جاری رہی۔'), null);
  assert.equal(
    unequalDates('He visited the shrine.', 'انہوں نے پیر صاحب کے مزار پر حاضری دی۔'),
    null,
  );
  assert.equal(unequalDates('Prices may rise in March next year.', 'قیمتیں بڑھ سکتی ہیں۔'), null);
  assert.equal(unequalDates('It opens on 3 May.', 'یہ 3 مئی کو کھلے گا۔'), null);
  assert.equal(unequalDates('Voting is on Saturday.', 'ووٹنگ ہفتے کو ہوگی۔'), null);
  assert.match(
    unequalDates('Voting is on Saturday.', 'ووٹنگ اتوار کو ہوگی۔'),
    /Saturday and Sunday/,
  );
  // "بروز <day>" is understood for all seven days of the week.
  for (const [enDay, urDay] of [
    ['Monday', 'بروز پیر'],
    ['Tuesday', 'بروز منگل'],
    ['Wednesday', 'بروز بدھ'],
    ['Thursday', 'بروز جمعرات'],
    ['Friday', 'بروز جمعہ'],
    ['Saturday', 'بروز ہفتہ'],
    ['Sunday', 'بروز اتوار'],
  ]) {
    assert.equal(
      unequalDates(`The meeting was held on ${enDay}.`, `اجلاس ${urDay} منعقد ہوا۔`),
      null,
      `${enDay} / ${urDay}`,
    );
  }
  assert.match(
    unequalDates('The meeting was held on Tuesday.', 'اجلاس بروز پیر منعقد ہوا۔'),
    /Tuesday and Monday/,
  );
});

test('10. the report counts publishers as groups, not only feeds', async () => {
  const { countPublisherGroups } = await import('../../../src/editions/edition-plan.js');
  const coverage = [
    { name: 'Geo News', publisher: 'geo-jang' },
    { name: 'Daily Jang', publisher: 'geo-jang' },
    { name: 'Aaj News', publisher: 'aaj' },
    { name: 'Aaj News Urdu', publisher: 'aaj' },
    { name: 'Global Voices', publisher: 'global-voices' },
  ];
  const sources = (...list) =>
    list.map((name) => ({ name, title: 'Title', url: 'https://x.example' }));
  const stories = [
    { coverage, sources: sources('Geo News', 'Daily Jang') },
    { coverage, sources: sources('Aaj News', 'Aaj News Urdu', 'Geo News') },
    { coverage, sources: sources('Global Voices') },
    { coverage: [], sources: sources('Unknown Feed') },
  ];
  assert.deepEqual(countPublisherGroups(stories), {
    'geo-jang': 2,
    aaj: 1,
    'global-voices': 1,
    'Unknown Feed': 1,
  });
  const config = JSON.parse(
    readFileSync(new URL('../../../config/sources.json', import.meta.url), 'utf8'),
  );
  const group = (id) => config.find((source) => source.id === id).publisher;
  assert.equal(group('geo'), group('jang'));
  assert.equal(group('aaj-urdu'), group('aaj-english'));
  assert.equal(group('bbc-world'), group('bbc-urdu'));
});
