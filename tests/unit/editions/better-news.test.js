// The rules of December 30: section, countries, repeats, mixed events, subjects, pictures, joins,
// places and deaths.
// All texts are invented. They have the form of mistakes in a real email.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateTriage } from '../../../src/ai/sorting.js';
import { validateWriting } from '../../../src/ai/writing-validation.js';
import { allCountries, countriesIn } from '../../../src/places/countries.js';
import { buildEdition } from '../../../src/editions/build-edition.js';
import { sortedStories } from '../../../src/editions/candidates.js';
import { planEdition } from '../../../src/editions/edition-plan.js';
import { planJoins } from '../../../src/editions/joins.js';
import {
  chooseStoriesToWrite,
  orderOthers,
  originalVersions,
  storiesToWriteAgain,
  writtenVersions,
} from '../../../src/editions/texts.js';
import { isPicturePost } from '../../../src/editions/rank.js';
import { areOtherNames } from '../../../src/matching/match.js';
import {
  articlesOfMainEvent,
  createStoryComparer,
  mayBeSameEvent,
} from '../../../src/matching/same-story.js';
import { isVaguePlace, placeOfStory } from '../../../src/places/story-place.js';

const NOW = Date.parse('2026-12-30T10:00:00Z');
const settings = JSON.parse(
  readFileSync(new URL('../../../config/settings.json', import.meta.url), 'utf8'),
);
let nextId = 100;
/** A finished story. @param {string} category @param {string} headline @param {string} text */
const story = (category, headline, text, over = {}) => {
  const story_id = (nextId += 1);
  const key = /\p{Script=Arabic}/u.test(headline) ? 'content_ur' : 'content_en';
  return {
    story_id,
    version_id: story_id,
    category,
    country: null,
    world_region: null,
    topic: 'other',
    importance: 6,
    is_ai: true,
    published_ms: NOW - 3600000,
    content_en: null,
    content_ur: null,
    coverage: [{ source_id: `s${story_id}`, name: `S${story_id}`, is_major: true }],
    sources: [{ name: `S${story_id}`, title: headline, url: `https://x.example/${story_id}` }],
    [key]: { headline, what_happened: text },
    ...over,
  };
};
const build = (stories) =>
  buildEdition({ stories, headlines: [], nowMs: NOW, slot: '15:00', settings });
const headline = (item) => (item.content_en ?? item.content_ur).headline;

test('1. the section is decided again from the finished text', () => {
  const section = (title, text, over) => {
    const { category, country, world_region } = placeOfStory(story('pakistan', title, text, over));
    return [category, country, world_region].join(' ');
  };
  assert.equal(
    section(
      'Kremlin rejects new sanctions',
      'A spokesman in Moscow said on Tuesday that Russia would answer the new sanctions.',
    ),
    'world Russia russia-ukraine',
  );
  assert.equal(
    section(
      'US Congress calls heads of chip companies',
      'Lawmakers in Washington want to question the companies in January.',
    ),
    'world United States americas',
  );
  assert.equal(
    section('Bus crash kills 12 in Nigeria', 'A bus hit a truck near Lagos on Monday.', {
      country: 'Pakistan',
    }),
    'world Nigeria africa',
  );
  assert.equal(
    section('South Korea widens naval patrol', 'Parliament in Seoul approved the plan.'),
    'world South Korea china-east-asia',
  );
  assert.equal(
    section(
      'جنوبی کوریا کی پارلیمنٹ نے بحری مشن منظور کر لیا',
      'سیول میں پارلیمنٹ نے منگل کو منصوبہ منظور کیا۔',
    ),
    'world South Korea china-east-asia',
  );
  assert.equal(
    section(
      'Oil tax rises in the United States',
      'Countries such as Pakistan may feel higher prices.',
    ),
    'world United States americas',
    'Pakistan is only an example',
  );
  // Pakistan takes part, also abroad.
  assert.equal(
    section('Pakistan beats Nepal in Doha final', 'The team won by three goals in Doha, Qatar.'),
    'pakistan Pakistan south-asia',
  );
  assert.equal(
    section(
      'PM Shehbaz signs trade deal in Riyadh',
      'He met the crown prince of Saudi Arabia on Monday.',
    ),
    'pakistan Pakistan south-asia',
  );
  assert.equal(
    section('Three Pakistanis hurt in Dubai fire', 'The fire began in a hotel in Dubai.'),
    'pakistan Pakistan south-asia',
  );
  assert.equal(
    placeOfStory(
      story(
        'world',
        'Foreign Office of Pakistan calls for calm in Yemen',
        'The statement came on Monday.',
      ),
    ).category,
    'pakistan',
  );
  // A named place decides.
  const placed = placeOfStory(
    story('pakistan', 'Parliament approves naval mission', 'The vote was on Tuesday.', {
      content_en: {
        headline: 'Parliament approves naval mission',
        what_happened: 'The vote was on Tuesday.',
        place: 'Seoul, South Korea',
      },
    }),
  );
  assert.deepEqual(placed, {
    category: 'world',
    country: 'South Korea',
    world_region: 'china-east-asia',
  });
  // A wrong country from the sorting does not stay when the text names another one.
  assert.equal(
    placeOfStory(
      story('world', 'South Korea sends ships', 'Seoul decided it on Tuesday.', {
        country: 'Saudi Arabia',
      }),
    ).country,
    'South Korea',
  );
  assert.equal(
    placeOfStory(story('sport', 'Kenyan wins marathon in Berlin, Germany', 'She ran on Sunday.'))
      .category,
    'sport',
  );
  // A story that kept the section of an older report.
  assert.deepEqual(
    placeOfStory(
      story('sport', 'Court in Lima takes citizenship of former envoy', 'He was a spy for years.'),
    ),
    { category: 'world', country: 'Peru', world_region: 'americas' },
  );
  assert.equal(
    placeOfStory(
      story(
        'pakistan',
        'Company closes hidden program in its chat app',
        'The software collected facts about computers of users.',
      ),
    ).category,
    'technology',
  );
  assert.equal(
    placeOfStory(story('pakistan', 'PTA blocks 20 apps', 'The software was sold in Lahore.'))
      .category,
    'pakistan',
  );
});

test('1. the section is checked before the choice, and the free place goes to another Pakistan story', () => {
  const words = [
    'bridge',
    'school',
    'hospital',
    'canal',
    'library',
    'museum',
    'airport',
    'stadium',
    'factory',
    'market',
    'railway',
    'tunnel',
  ];
  const pakistan = words.map((word, index) =>
    story('pakistan', `Lahore opens new ${word}`, `Mayor visited ${word} number ${index + 20}.`, {
      importance: 5,
      topic: ['national', 'economy', 'security', 'courts'][index % 4],
    }),
  );
  const foreign = story(
    'pakistan',
    'Norway elects new president of parliament',
    'The vote in Oslo was on Monday.',
    { importance: 9 },
  );
  const { chosen } = build([foreign, ...pakistan]);
  assert.equal(chosen.find((item) => item.story_id === foreign.story_id).category, 'world');
  const without = build(pakistan).chosen.filter((item) => item.category === 'pakistan').length;
  assert.equal(
    chosen.filter((item) => item.category === 'pakistan').length,
    Math.min(without, settings.sections.pakistan.max),
  );

  // The new section is saved, also when Gemini names it, and the section that lost a story comes
  // first for the other texts.
  const article = {
    id: 1,
    ai_mode: 'full',
    source_name: 'S',
    title: 'T',
    snippet: 'x',
    url: 'https://x.example/1',
    published_ms: NOW,
  };
  const write = (category, en, ur, extra = {}) =>
    writtenVersions(
      [{ story_id: 1, category, articles: [article] }],
      [{ story_ref: 1, english: en, urdu: ur, ...extra }],
    )[0];
  const moved = write(
    'pakistan',
    { headline: 'Norway elects speaker', what_happened: 'It was in Oslo.' },
    { headline: 'ناروے میں اسپیکر کا انتخاب', what_happened: 'یہ اوسلو میں ہوا۔' },
  );
  assert.deepEqual(
    [moved.category, moved.country, moved.world_region],
    ['world', 'Norway', 'europe'],
  );
  const spy = write(
    'sport',
    {
      headline: 'Peru jails former envoy for spying',
      what_happened: 'A court in Lima decided it.',
    },
    { headline: 'پیرو', what_happened: 'لیما' },
    { category: 'world' },
  );
  assert.deepEqual([spy.category, spy.country], ['world', 'Peru']);
  const others = orderOthers(
    [
      { story_id: 1, category: 'pakistan', is_selected: true },
      { story_id: 2, category: 'world' },
      { story_id: 3, category: 'pakistan' },
    ],
    [moved],
  );
  assert.deepEqual(
    others.map((item) => item.story_id),
    [3, 2],
  );
});

test('1. sorting: a foreign title is not Pakistan news, also when Gemini says so', () => {
  const candidate = (id, title, snippet = '') => ({
    id,
    title,
    snippet,
    article_ids: [id],
    full_article_ids: [id],
    category_hint: 'pakistan',
    region: 'pakistan',
    source_count: 1,
    linked_story_id: null,
  });
  const answer = (id) => ({
    article_ids: [id],
    existing_story_id: null,
    category: 'pakistan',
    importance: 6,
    status: 'new',
    country: 'Pakistan',
    world_region: 'south-asia',
    topic: 'other',
  });
  const sorted = sortedStories(
    [
      candidate(1, 'Kremlin rejects new sanctions'),
      candidate(2, 'Kremlin invites guests', 'Foreign Minister of Pakistan will attend.'),
      candidate(3, 'New bus line opens'),
    ],
    [answer(1), answer(2), answer(3)],
  );
  assert.deepEqual(
    sorted.map((item) => `${item.category} ${item.country}`),
    ['world Russia', 'pakistan Pakistan', 'pakistan Pakistan'],
  );
});

test('2. every country is known in English and Urdu', () => {
  const codes =
    'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VE VN YE ZM ZW PS VA'.split(
      ' ',
    );
  assert.ok(allCountries().length >= codes.length);
  for (const [locale, wrap] of /** @type {const} */ ([
    ['en', (name) => `Floods in ${name} hurt thousands`],
    ['ur', (name) => `${name} میں سیلاب سے ہزاروں متاثر`],
  ])) {
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const missing = codes.filter(
      (code) => countriesIn(wrap(names.of(code).replace(/ \(.*\)/, ''))).length === 0,
    );
    assert.deepEqual(
      missing.filter((code) => !(locale === 'ur' && code === 'PW')),
      [],
      `${locale}: Palau in Urdu is also a food`,
    );
  }
  assert.deepEqual(
    [
      countriesIn('Nigerian troops enter Abuja'),
      countriesIn('سیول میں جنوبی کوریائی وزیر'),
      countriesIn('Danes vote in Copenhagen'),
    ],
    [['nigeria'], ['south-korea'], ['denmark']],
  );
});

test('2. words with two meanings are only countries when the text shows it', () => {
  const none = [
    'Michael Jordan opens a restaurant',
    'Chad Smith plays drums',
    'He ate turkey on Thursday',
    'بے چین شہری گھروں سے نکل آئے',
    'وہ چین کی نیند سو گیا',
    'شام کو بارش ہوگی',
    'مالی مدد کا اعلان',
  ];
  for (const title of none) assert.deepEqual(countriesIn(title), [], title);
  for (const [title, id] of /** @type {const} */ ([
    ['Jordan and Syria open the border', 'jordan'],
    ['Chad closes its border with Sudan', 'chad'],
    ['Voters in Atlanta, Georgia go to the polls', 'us'],
    ['Georgia protests continue in Tbilisi', 'georgia'],
    ['چین کے صدر کا دورہ', 'china'],
    ['شام میں فضائی حملہ', 'syria'],
    ['اردن کے بادشاہ کی ملاقات', 'jordan'],
  ]))
    assert.ok(countriesIn(title).includes(id), `${title}: ${countriesIn(title)}`);
});

const arrestEn =
  'Police in Dhaka arrested former captain Tamzid Karimov on Monday in a case about a street attack. A court gave police six days to question him.';
test('3. one event is in the email once, in all sections and both languages, and keeps all links', () => {
  const both = (en, enText, ur, urText, names) => ({
    content_en: { headline: en, what_happened: enText, names },
    content_ur: { headline: ur, what_happened: urText },
  });
  const first = story('sport', 'x', 'x', {
    ...both(
      'Former Bangladesh captain Tamzid Karimov arrested',
      arrestEn,
      'بنگلہ دیش کے سابق کپتان تمزید کریموف گرفتار',
      'پولیس نے پیر کو ڈھاکا میں سابق کپتان تمزید کریموف کو گرفتار کیا۔ عدالت نے چھ روزہ ریمانڈ دیا۔',
      ['Tamzid Karimov'],
    ),
    importance: 7,
  });
  const second = story(
    'world',
    'x',
    'x',
    both(
      'Court gives police six days to question Tamzid Karimov',
      'A court in Dhaka sent the former captain Tamzid Karimov to custody on Tuesday. He was arrested after a street attack.',
      'عدالت نے تمزید کریموف کا چھ روزہ ریمانڈ منظور کر لیا',
      'ڈھاکا کی عدالت نے منگل کو سابق کپتان تمزید کریموف کو ریمانڈ پر بھیج دیا۔',
      ['Tamzid Karimov', 'Dhaka'],
    ),
  );
  const urdu = story(
    'sport',
    'بنگلہ دیش کے سابق کپتان تمزید کریموف گرفتار، چھ روزہ ریمانڈ',
    'پولیس نے ڈھاکا میں سابق کپتان تمزید کریموف کو گرفتار کیا اور عدالت نے چھ روزہ ریمانڈ دیا۔',
    { is_ai: false },
  );
  const { chosen, left_out } = build([first, second, urdu]);
  assert.deepEqual(
    chosen.map((item) => item.story_id),
    [first.story_id],
    'the explained and more important one stays',
  );
  assert.deepEqual(
    chosen[0].sources.map((source) => source.name).sort(),
    [first, second, urdu].map((item) => `S${item.story_id}`).sort(),
  );
  assert.deepEqual(chosen[0].repeats.map((item) => item.story_id).sort(), [
    second.story_id,
    urdu.story_id,
  ]);
  assert.equal(
    left_out.filter(({ reason }) => reason === 'the same event as another story').length,
    2,
  );

  const pact = (category, title, text) => story(category, title, text);
  const twice = build([
    pact(
      'pakistan',
      'Saudi cabinet approves trade agreement between Pakistan and Gulf states',
      'The cabinet in Riyadh approved the free trade agreement between Pakistan and the Gulf states on Tuesday.',
    ),
    pact(
      'business',
      'Saudi Arabia approves free trade agreement of Pakistan and Gulf states',
      'The Saudi cabinet approved the free trade agreement between Pakistan and the Gulf states in Riyadh on Tuesday.',
    ),
  ]);
  assert.equal(twice.chosen.length, 1, 'one agreement in two sections');
});

test('3. different events stay apart', () => {
  const pairs = [
    [
      'Bus crash in Lagos kills 12',
      'A bus hit a truck on Monday. Police closed the road.',
      'Bus crash in Nairobi kills 7',
      'A bus fell from a bridge on Monday. Police closed the road.',
    ],
    [
      'Gold price rises by 2,000 rupees',
      'Gold in Karachi costs more after world prices rose.',
      'Gold price falls by 1,500 rupees',
      'Gold in Karachi costs less after world prices fell.',
    ],
    [
      'Governor asks party for better schools',
      'Governor Adil Rahim spoke in Multan about schools and teachers.',
      'Governor meets farmers about water',
      'Governor Adil Rahim heard farmers in Sukkur, who need more canal water.',
    ],
    [
      'Court jails 5 men for robbery in Quetta',
      'The judge gave them ten years on Tuesday.',
      'Court frees 3 men in Peshawar murder case',
      'The judge found no proof on Tuesday.',
    ],
  ];
  for (const [a, aText, b, bText] of pairs) {
    const [left, right] = [story('world', a, aText), story('world', b, bText)];
    assert.equal(createStoryComparer([left, right]).isSame(left, right), false, `${a} / ${b}`);
  }
});

test('5. at most two stories about one subject are in the whole email', () => {
  const strikes = [
    [
      'world',
      'US strikes on Peru: warplanes hit port of Callao',
      'Warplanes hit the port at night.',
    ],
    [
      'world',
      'Protests in Europe against US strikes on Peru',
      'Thousands marched in Paris and Rome.',
    ],
    ['business', 'Shares fall after US strikes on Peru', 'Markets in Tokyo lost two percent.'],
    ['technology', 'Internet fails in Peru after US strikes', 'A cable was cut near Lima.'],
    ['pakistan', 'Pakistan condemns US strikes on Peru', 'The Foreign Office called for talks.'],
  ].map(([category, title, text]) => story(category, title, text));
  const other = story('world', 'Volcano erupts in Iceland', 'People left a town near Reykjavik.');
  const { chosen, left_out } = build([...strikes, other]);
  assert.equal(
    chosen.filter((item) => strikes.some(({ story_id }) => story_id === item.story_id)).length,
    2,
  );
  assert.ok(chosen.some((item) => item.story_id === other.story_id));
  assert.ok(left_out.some(({ reason }) => reason === 'enough stories about this subject'));
  // Also before writing, so Gemini does not write five of them.
  const waiting = strikes.map((item) => ({
    story_id: item.story_id,
    category: item.category,
    importance: 6,
    headline: headline(item),
    published_ms: NOW,
    articles: [
      {
        id: item.story_id,
        source_id: 's',
        source_name: 'S',
        ai_mode: 'full',
        is_major: true,
        language: 'en',
        title: headline(item),
        snippet: item.content_en.what_happened,
      },
    ],
  }));
  assert.equal(
    chooseStoriesToWrite({ waiting, ready: [], nowMs: NOW, slot: '15:00', settings }).filter(
      (item) => item.is_selected,
    ).length,
    2,
  );
});

test('6. a picture with a description is not news', () => {
  for (const [title, text] of [
    ['Image of the day: ice on a lake', ''],
    ['Hubble captures a spiral galaxy', 'The galaxy is far away.'],
    ['A quiet valley on Mars', 'This image from an orbiter shows a valley.'],
    ['The week in pictures', ''],
    ['آج کی تصویر: جھیل پر برف', ''],
  ])
    assert.equal(isPicturePost(title, text), true, title);
  for (const [title, text] of [
    ['NASA launches new Moon probe', 'The rocket left Florida.'],
    ['Hubble discovers water on a far planet', 'Scientists say so.'],
    ['Satellite images show damage at Iranian port', 'Ships burned.'],
    ['Police release image of suspect', ''],
    ['PM shares his vision for schools', ''],
    ['Artist wins award for picture book', ''],
  ])
    assert.equal(isPicturePost(title, text), false, title);
  const { chosen, left_out } = build([
    story('technology', 'Hubble captures a spiral galaxy', 'The galaxy is far away.', {
      importance: 8,
    }),
    story('technology', 'New chip factory opens in Vietnam', 'It makes chips for cars.'),
  ]);
  assert.deepEqual([chosen.length, left_out[0].reason], [1, 'only a picture']);
  const [sorted] = sortedStories(
    [
      {
        id: 1,
        title: 'Image of the day: ice',
        snippet: '',
        article_ids: [1],
        full_article_ids: [1],
      },
    ],
    [
      {
        article_ids: [1],
        existing_story_id: null,
        category: 'technology',
        importance: 7,
        status: 'new',
        country: null,
        world_region: 'other',
        topic: 'other',
      },
    ],
  );
  assert.equal(sorted.importance, 2);
});

test('7. a joined story takes section, country and place from the newest report about the event', () => {
  const at = (story_id, title, published_ms, over) => ({
    story_id,
    headline: title,
    state: 'waiting',
    importance: 6,
    published_ms,
    category: 'world',
    country: null,
    world_region: null,
    topic: 'other',
    ...over,
  });
  const stories = [
    at(1, 'Ferry sinks near Sicily, rescue starts', 100, {
      importance: 8,
      category: 'sport',
      country: 'Malta',
      world_region: 'other',
    }),
    at(2, 'Ferry sinks near Sicily, 40 people rescued', 300, {
      country: 'Italy',
      world_region: 'europe',
    }),
    at(3, 'Union condemns safety after ferry sinks near Sicily', 400, {
      category: 'business',
      country: 'France',
      world_region: 'europe',
    }),
  ];
  const {
    joins: [join],
  } = planJoins([{ relation: 'same', story_ids: [1, 2, 3] }], stories);
  assert.deepEqual(
    [join.keep, join.category, join.country, join.world_region],
    [1, 'world', 'Italy', 'europe'],
    'not the reaction, although it is newer',
  );
});

test('4. reports about another event are not joined, only because Gemini says so', () => {
  assert.equal(
    mayBeSameEvent(
      'Footballer asks leaders to end wars',
      'Putin phones president of Peru after US strike',
    ),
    false,
  );
  assert.equal(mayBeSameEvent('US strikes on Peru kill 12', 'کیوبا میں انتخابات مکمل'), false);
  assert.equal(
    mayBeSameEvent('US strikes on Peru condemned', 'پیرو پر امریکی حملے، 12 ہلاک'),
    true,
  );
  assert.equal(
    mayBeSameEvent('US warplanes strike port in Peru', 'Peru says US strike hit its port'),
    true,
  );
  const joined = planJoins(
    [{ relation: 'same', story_ids: [1, 2, 3] }],
    [
      {
        story_id: 1,
        headline: 'US warplanes strike port in Peru',
        state: 'sent',
        importance: 8,
        published_ms: 1,
      },
      {
        story_id: 2,
        headline: 'Peru says US strike hit its port',
        state: 'waiting',
        importance: 6,
        published_ms: 2,
      },
      {
        story_id: 3,
        headline: 'Former US envoy loses citizenship for spying for Peru',
        state: 'waiting',
        importance: 6,
        published_ms: 3,
      },
    ],
  );
  assert.deepEqual(
    [joined.joins[0].drop, joined.events],
    [[2], [{ event_id: 1, story_ids: [1, 3] }]],
    'it is only related',
  );
  // The same when a new report is added to a known story, or two reports are put together.
  const candidate = (id, title) => ({
    id,
    title,
    snippet: '',
    article_ids: [id],
    full_article_ids: [id],
  });
  const answer = {
    article_ids: [1, 2],
    existing_story_id: 50,
    category: 'world',
    importance: 6,
    status: 'development',
    country: 'Peru',
    world_region: 'americas',
    topic: 'other',
  };
  const sorted = sortedStories(
    [
      candidate(1, 'Former US envoy loses citizenship for spying for Peru'),
      candidate(2, 'Volcano erupts in Iceland'),
    ],
    [answer],
    [{ id: 50, headline: 'US warplanes strike port in Peru' }],
  );
  assert.deepEqual(
    sorted.map((item) => [item.article_ids, item.status, item.existing_story_id]),
    [
      [[1], 'new', null],
      [[2], 'new', null],
    ],
  );
});

// One written story, as Gemini gives it.
const english = {
  headline: 'Former envoy Rosalba loses citizenship for spying',
  what_happened: 'A court in Miami took the citizenship of former envoy Rosalba on Monday.',
  reading: ['A court decided it.'],
};
const urdu = {
  headline: 'سابق سفیر روزالبا کی شہریت جاسوسی پر منسوخ',
  what_happened: 'میامی کی عدالت نے پیر کو سابق سفیر روزالبا کی شہریت منسوخ کر دی۔',
  reading: ['عدالت نے فیصلہ کیا۔'],
};
const reports = [
  {
    id: 1,
    source: 'S1',
    language: 'en',
    title: 'Former envoy Rosalba loses citizenship after spying case',
    text: 'A court in Miami took the citizenship of former envoy Rosalba, who admitted spying for years.',
    published_ms: 1,
  },
  {
    id: 2,
    source: 'S2',
    language: 'en',
    title: 'US warplanes bomb military port at night',
    text: 'Warplanes bombed a military port and destroyed radar stations at night, the army said.',
    published_ms: 2,
  },
];
const write = (extra = {}, { articles = reports, ...options } = {}) =>
  validateWriting(
    JSON.stringify({
      stories: [{ story_ref: 7, what_changed: null, kind: 'event', english, urdu, ...extra }],
    }),
    [
      {
        story_ref: 7,
        short_max: 600,
        reading_max_words: 60,
        source_text: articles.map(({ title, text }) => `${title}\n${text}`).join('\n'),
        articles,
        has_previous: false,
        needs_attribution: false,
        published_ms: NOW,
      },
    ],
    options,
  );
const mixed = {
  english: {
    ...english,
    what_happened: `${english.what_happened} US warplanes bombed a military port and destroyed radar stations.`,
  },
  urdu: {
    ...urdu,
    what_happened: `${urdu.what_happened} امریکی طیاروں نے فوجی بندرگاہ پر بمباری کی۔`,
  },
};

test('4. a story that mixes two events is refused, also in the last try', () => {
  assert.deepEqual(write().refused, []);
  for (const isLastTry of [false, true])
    assert.match(
      write(mixed, { isLastTry }).refused[0].reason,
      /mixes two events.*warplanes/,
      `last try: ${isLastTry}`,
    );
  assert.match(
    write({
      english: {
        ...english,
        headline: 'Former envoy Rosalba loses citizenship as US warplanes bomb port',
      },
    }).refused[0].reason,
    /mixes two events/,
    'in the headline',
  );
  const linked = [
    {
      ...reports[0],
      text: `${reports[0].text} The decision came hours after US warplanes bombed a military port and destroyed radar stations.`,
    },
    reports[1],
  ];
  assert.deepEqual(write(mixed, { articles: linked }).refused, [], 'a report connects them');
  // Gemini names the second event, and no report connects it.
  const named = {
    ...mixed,
    second_event: { event: 'US warplanes bombed a military port', connected_by: null },
  };
  assert.match(
    write(named, { articles: [reports[0], { ...reports[1], language: 'ur' }] }).refused[0].reason,
    /mixes two events/,
  );
});

test('4. after a mix only the reports about the main event are asked again, and a story without AI text is not the first one', () => {
  const article = (id, title, snippet) => ({
    id,
    ai_mode: 'full',
    language: 'en',
    title,
    snippet,
    published_ms: id,
  });
  const articles = [
    article(1, reports[0].title, reports[0].text),
    article(2, reports[1].title, reports[1].text),
    article(
      3,
      'Rosalba, former envoy, loses citizenship in spying case',
      'The court in Miami took the citizenship of the former envoy for spying.',
    ),
  ];
  assert.deepEqual(
    articlesOfMainEvent(articles).map(({ id }) => id),
    [1, 3],
  );
  const [again] = storiesToWriteAgain(
    [{ story_id: 7, is_selected: true, articles }],
    [{ story_id: 7, reason: write(mixed).refused[0].reason }],
  );
  assert.deepEqual(
    again.articles.map(({ id }) => id),
    [1, 3],
  );
  assert.equal(
    storiesToWriteAgain(
      [{ story_id: 7, is_selected: true, articles }],
      [{ story_id: 7, reason: 'too long' }],
    )[0].articles.length,
    3,
  );
  const original = story('world', reports[0].title, reports[0].text, {
    is_ai: false,
    importance: 10,
  });
  const good = story('world', 'Volcano erupts in Iceland', 'People left a town.', {
    importance: 6,
  });
  assert.equal(
    planEdition([original, good], { settings, nowMs: NOW, slot: '15:00' }).chosen[0],
    good,
  );
});

test('8. "Worldwide" is never a place', () => {
  for (const place of [
    'Worldwide',
    'Global',
    'International',
    'Various countries',
    'دنیا بھر',
    'عالمی',
    '',
    null,
  ])
    assert.equal(isVaguePlace(place), true, String(place));
  for (const place of [
    'Havana, Cuba',
    'International Space Station',
    'Multan',
    'ہوانا، کیوبا',
    'International waters near Yemen',
  ])
    assert.equal(isVaguePlace(place), false, place);
  const place = { english: 'Worldwide', urdu: 'دنیا بھر' };
  assert.equal(
    write({ place }).stories[0].english.place,
    null,
    'it is left out, and the text need not name it',
  );
  assert.match(
    write({
      english: {
        ...english,
        what_happened: 'A court took the citizenship of former envoy Rosalba in Worldwide.',
      },
    }).refused[0].reason,
    /not a place/,
  );
  assert.equal(
    write({
      place: { english: 'Miami, United States', urdu: 'میامی، امریکا' },
      english: {
        ...english,
        what_happened:
          'A court in Miami, United States, took the citizenship of former envoy Rosalba.',
      },
      urdu: {
        ...urdu,
        what_happened: 'امریکا کے شہر میامی کی عدالت نے سابق سفیر روزالبا کی شہریت منسوخ کر دی۔',
      },
    }).stories[0].english.place,
    'Miami, United States',
  );
  assert.equal(
    placeOfStory(
      story('technology', 'New phone standard ready', 'Companies agreed on it.', {
        country: 'International',
      }),
    ).country,
    null,
  );
  const country = (name) =>
    validateTriage(
      JSON.stringify({
        stories: [
          {
            article_ids: [1],
            existing_story_id: null,
            category: 'world',
            importance: 5,
            status: 'new',
            country: name,
          },
        ],
      }),
      { articleIds: [1], storyIds: [], categories: ['world'] },
    ).stories[0].country;
  assert.deepEqual([country('Worldwide'), country('Peru')], ['International', 'Peru']);
});

test('9. the newest official number of deaths counts, and a higher one is named in one sentence', () => {
  const quake = (number) => ({
    english: {
      headline: `Bus crash in Lima kills ${number}`,
      what_happened: `A bus fell from a bridge in Lima on Monday and ${number} people died.`,
      reading: ['A bus fell.'],
    },
    urdu: {
      headline: `لیما میں بس حادثہ، ${number} افراد ہلاک`,
      what_happened: `پیر کو لیما میں بس پل سے گر گئی اور ${number} افراد ہلاک ہوئے۔`,
      reading: ['بس گر گئی۔'],
    },
    deaths: number,
  });
  const articles = [
    {
      id: 1,
      source: 'Old Times',
      language: 'en',
      title: 'Bus crash in Lima kills 9',
      text: 'Police said 9 people died when a bus fell from a bridge in Lima.',
      published_ms: 1,
    },
    {
      id: 2,
      source: 'New Times',
      language: 'en',
      title: 'Bus crash in Lima: police raise toll',
      text: 'Police said 12 people were killed when a bus fell from a bridge in Lima.',
      published_ms: 3,
    },
    {
      id: 3,
      source: 'City Radio',
      language: 'en',
      title: 'Bus crash in Lima leaves 15 dead',
      text: 'City Radio counted 15 dead after a bus fell from a bridge.',
      published_ms: 2,
    },
  ];
  assert.match(
    write(quake(9), { articles }).refused[0].reason,
    /newest official number of deaths is 12 \(New Times\), not 9/,
  );
  const [result] = write(quake(12), { articles }).stories;
  assert.deepEqual(
    [result.english.conflicting_reports, result.urdu.conflicting_reports],
    ['City Radio reports 15 deaths.', 'City Radio کے مطابق 15 افراد ہلاک ہوئے۔'],
  );
  const [named] = write(
    {
      ...quake(12),
      higher_deaths: { number: 15, source: { english: 'City Radio', urdu: 'سٹی ریڈیو' } },
    },
    { articles },
  ).stories;
  assert.equal(named.urdu.conflicting_reports, 'سٹی ریڈیو کے مطابق 15 افراد ہلاک ہوئے۔');
  assert.equal(
    write(
      {
        ...quake(12),
        higher_deaths: { number: 40, source: { english: 'City Radio', urdu: 'سٹی ریڈیو' } },
      },
      { articles: articles.slice(0, 2) },
    ).stories[0].english.conflicting_reports,
    null,
    'an invented number is not used',
  );
});

test('4. a sentence that begins with "Meanwhile" is about another event and goes, in both languages', () => {
  const text = {
    english: {
      ...english,
      what_happened: `${english.what_happened} Meanwhile, a minister visited a farm near the lake.`,
    },
    urdu: {
      ...urdu,
      what_happened: `${urdu.what_happened} دریں اثنا ایک وزیر نے جھیل کے قریب فارم کا دورہ کیا۔`,
    },
  };
  const [result] = write(text).stories;
  assert.deepEqual(
    [result.english.what_happened, result.urdu.what_happened],
    [english.what_happened, urdu.what_happened],
  );
});

test('the short text is clear alone, and empty sentences are removed in both languages', () => {
  const [result] = write({
    english: { ...english, what_happened: `${english.what_happened} More details are awaited.` },
    urdu: { ...urdu, what_happened: `${urdu.what_happened} مزید تفصیلات کا انتظار ہے۔` },
  }).stories;
  assert.deepEqual(
    [result.english.what_happened, result.urdu.what_happened],
    [english.what_happened, urdu.what_happened],
  );
  const prompt = readFileSync(new URL('../../../prompts/editor.md', import.meta.url), 'utf8');
  assert.match(
    prompt,
    /what_happened:.*who, what, where, when, and the result.*only one fact, one sentence is enough/,
  );
});

test('both languages name the same person, and a name from an older time is refused in the last try too', () => {
  for (const [en, ur] of [
    ['Karin Holmström', 'نیلوفر ابدالی'],
    ['Tomas Brandvik', 'رولف ایکلنڈ'],
  ])
    assert.equal(areOtherNames(en, ur), true, en);
  for (const [en, ur] of [
    ['Rosalba Quintero', 'روزالبا کوئنٹیرو'],
    ['Jawad Butt', 'جواد بٹ'],
    ['Huzaifa Shahid', 'حذیفہ شاہد'],
    ['United States', 'ریاستہائے متحدہ'],
    ['Finance Ministry', 'وزارت خزانہ'],
    ['OGRA', 'اوگرا'],
  ])
    assert.equal(areOtherNames(en, ur), false, en);
  const names = [{ english: 'Karin Holmström', urdu: 'نیلوفر ابدالی' }];
  const both = {
    english: {
      headline: 'Minister opens bridge in Lima',
      what_happened: 'Minister Karin Holmström opened a bridge in Lima on Monday.',
      reading: ['A bridge was opened.'],
    },
    urdu: {
      headline: 'وزیر نے لیما میں پل کا افتتاح کر دیا',
      what_happened: 'وزیر نیلوفر ابدالی نے پیر کو لیما میں پل کا افتتاح کیا۔',
      reading: ['پل کا افتتاح ہوا۔'],
    },
  };
  const urduArticle = {
    ...reports[0],
    ai_mode: 'full',
    source_name: 'S1',
    url: 'https://x.example/ur',
    language: 'ur',
    title: 'وزیر نیلوفر ابدالی نے لیما میں پل کا افتتاح کیا',
    snippet: 'وزیر نیلوفر ابدالی نے پیر کو لیما میں پل کا افتتاح کیا۔',
    text: '',
  };
  for (const isLastTry of [false, true]) {
    const res = write({ ...both, names }, { articles: [urduArticle], isLastTry });
    assert.deepEqual(res.stories, [], `last try: ${isLastTry}`);
    assert.match(
      res.refused[0].reason,
      /different people: Karin Holmström and نیلوفر ابدالی/,
      `last try: ${isLastTry}`,
    );
  }
  const [fallback] = originalVersions([
    { story_id: 7, category: 'world', articles: [urduArticle] },
  ]);
  assert.deepEqual(
    [fallback.is_ai, fallback.content_en, fallback.content_ur.headline],
    [false, null, urduArticle.title],
  );
  assert.equal(
    write(
      { ...both, names },
      {
        articles: [
          { ...reports[0], title: 'Minister Karin Holmström opens a bridge in Lima', text: '' },
        ],
      },
    ).stories.length,
    1,
    'the name is in the source',
  );
  // Other small differences between the languages stay allowed in the last try.
  const minor = {
    names: [{ english: 'Lima', urdu: 'لیما' }],
    english: {
      headline: 'Minister opens bridge in Lima',
      what_happened: 'A minister opened a bridge in Lima on Monday.',
      reading: ['A bridge was opened.'],
    },
    urdu: {
      headline: 'وزیر نے پل کا افتتاح کر دیا',
      what_happened: 'ایک وزیر نے پیر کو پل کا افتتاح کیا۔',
      reading: ['پل کا افتتاح ہوا۔'],
    },
  };
  assert.match(
    write(minor, { articles: [urduArticle], isLastTry: false }).refused[0].reason,
    /only one language .* names Lima/,
  );
  const lastMinor = write(minor, { articles: [urduArticle], isLastTry: true });
  assert.deepEqual(lastMinor.refused, []);
  assert.match(lastMinor.stories[0].note, /only one language .* names Lima/);
});

test('the Moon, Mars and space are not put "in" a country, while space agencies and launches stay allowed', () => {
  const prompt = readFileSync(new URL('../../../prompts/editor.md', import.meta.url), 'utf8');
  assert.match(prompt, /where the event happened, not where the subject of the story is/i);
  assert.match(prompt, /Never add a country to a sentence only to name the place/i);

  const spaceStory = (enWhat, urWhat, extra = {}) =>
    write(
      {
        place: { english: 'United States', urdu: 'ریاستہائے متحدہ' },
        english: {
          headline: 'Firm seeks licence for space network',
          what_happened: enWhat,
          reading: ['A firm filed an application.'],
        },
        urdu: {
          headline: 'کمپنی کی خلائی نیٹ ورک کے لائسنس کی درخواست',
          what_happened: urWhat,
          reading: ['کمپنی نے درخواست دائر کی۔'],
        },
        ...extra,
      },
      {
        articles: [
          {
            ...reports[0],
            title: 'US firm seeks licence for lunar and Mars missions from Florida',
            text: 'The US space agency and regulators reviewed the application in Washington, China, India and Russia.',
          },
        ],
        ...extra.options,
      },
    );

  // Refused in the first try in English.
  for (const badEn of [
    'A firm sought approval to offer communication services for moon missions in the United States.',
    'Engineers proposed a new mission to Mars in China.',
    'The company plans networks for outer space in India.',
    'A startup wants to run space missions in Russia.',
  ]) {
    const res = spaceStory(badEn, 'ایک کمپنی نے پیر کو امریکی حکومت سے درخواست کی۔');
    assert.match(res.refused[0]?.reason ?? '', /Moon, Mars or space "in" a country/, badEn);
  }
  // Allowed in the last try with a note.
  const lastTry = spaceStory(
    'A firm sought approval to offer communication services for moon missions in the United States.',
    'ایک کمپنی نے پیر کو امریکی حکومت سے درخواست کی۔',
    { options: { isLastTry: true } },
  );
  assert.deepEqual(lastTry.refused, []);
  assert.match(lastTry.stories[0].note, /Moon, Mars or space "in" a country/);

  // Refused in the first try in Urdu.
  for (const badUr of [
    'ایک کمپنی نے امریکا میں چاند کے مشنز کے لیے مواصلاتی خدمات کی اجازت مانگی۔',
    'ایک کمپنی نے چین میں مریخ کے مشن کے لیے درخواست دی۔',
    'ایک کمپنی نے امریکا میں خلائی مشنز کے لیے نیٹ ورک کی اجازت مانگی۔',
    'چاند کے مشنز امریکا میں شروع کرنے کی درخواست دائر کی گئی۔',
  ]) {
    const res = spaceStory(
      'A company asked the American government on Monday for a network licence.',
      badUr,
    );
    assert.match(res.refused[0]?.reason ?? '', /Moon, Mars or space "in" a country/, badUr);
  }

  // Allowed phrasings: space agencies, launches from a place, moon sightings, and non-outer-space
  // uses.
  for (const [goodEn, goodUr] of [
    [
      'The US space agency approved communication services for moon missions on Monday.',
      'امریکی خلائی ادارے نے پیر کو چاند کے مشنز کے لیے مواصلاتی خدمات منظور کر لیں۔',
    ],
    [
      'A lunar probe launched from Florida on Monday.',
      'چاند کا تحقیقی جہاز پیر کو فلوریڈا سے روانہ ہوا۔',
    ],
    [
      'A company in the United States sought approval for moon missions.',
      'امریکا میں ایک کمپنی نے چاند کے مشنز کے لیے اجازت مانگی۔',
    ],
    [
      'The Eid moon was sighted in Pakistan on Monday.',
      'پاکستان میں پیر کو عید کا چاند نظر آ گیا۔',
    ],
  ]) {
    const res = spaceStory(goodEn, goodUr, { place: null });
    assert.deepEqual(res.refused, [], `${goodEn} / ${goodUr}`);
  }
});

test('deaths from protests are left out of "Reports differ" when a former captain custody story is not about deaths', () => {
  const articles = [
    {
      id: 1,
      source: 'Dhaka Daily',
      language: 'en',
      title: 'Former captain Tariq Hasan sent to six-day custody',
      text: 'A court in Dhaka sent former national captain Tariq Hasan to six days of police custody on Monday in a case over attacks during protests.',
      published_ms: 1,
    },
    {
      id: 2,
      source: 'Metro News',
      language: 'en',
      title: 'Former captain Tariq Hasan remanded in protest case',
      text: 'Police took former captain Tariq Hasan into custody on Monday. Metro News noted that 17 people died in protests across the city.',
      published_ms: 2,
    },
  ];
  const custody = {
    place: { english: 'Dhaka, Bangladesh', urdu: 'ڈھاکا، بنگلہ دیش' },
    deaths: null,
    higher_deaths: { number: 17, source: { english: 'Metro News', urdu: 'میٹرو نیوز' } },
    english: {
      headline: 'Former captain Tariq Hasan sent to six-day custody in Bangladesh',
      what_happened:
        'A court in Dhaka, Bangladesh sent former national captain Tariq Hasan to six days of police custody on Monday over a protest case.',
      conflicting_reports: 'Metro News reports 17 deaths in the protests.',
      reading: ['A court placed Tariq Hasan in custody.'],
    },
    urdu: {
      headline: 'بنگلہ دیش میں سابق کپتان طارق حسن چھ روزہ پولیس حراست میں',
      what_happened:
        'بنگلہ دیش کے شہر ڈھاکا کی عدالت نے پیر کو سابق قومی کپتان طارق حسن کو مظاہروں سے جڑے مقدمے میں چھ روزہ پولیس حراست میں بھیج دیا۔',
      conflicting_reports: 'میٹرو نیوز کے مطابق مظاہروں میں 17 افراد ہلاک ہوئے۔',
      reading: ['عدالت نے طارق حسن کو حراست میں بھیج دیا۔'],
    },
  };
  const { stories, refused } = write(custody, { articles });
  assert.deepEqual(refused, []);
  assert.deepEqual(
    [stories[0].english.conflicting_reports, stories[0].urdu.conflicting_reports],
    [null, null],
  );

  // A real disagreement about the custody itself stays.
  const custodyDiff = write(
    {
      ...custody,
      higher_deaths: null,
      english: {
        ...custody.english,
        conflicting_reports:
          'Police sought six days of custody while defence lawyers asked for bail.',
      },
      urdu: {
        ...custody.urdu,
        conflicting_reports:
          'پولیس نے چھ روزہ ریمانڈ مانگا جبکہ وکلائے صفائی نے ضمانت کی درخواست کی۔',
      },
    },
    { articles },
  );
  assert.deepEqual(custodyDiff.refused, []);
  assert.equal(
    custodyDiff.stories[0].english.conflicting_reports,
    'Police sought six days of custody while defence lawyers asked for bail.',
  );
});

test('a place may be named in another form, and deaths of another event are left out', () => {
  const both = {
    place: { english: 'United States', urdu: 'ریاستہائے متحدہ' },
    english: {
      headline: 'Company asks for moon network',
      what_happened:
        'A company asked the American government on Monday for a network near the moon.',
      conflicting_reports: 'Reports say that 17 people died in protests.',
      reading: ['A company asked.'],
    },
    urdu: {
      headline: 'کمپنی کی چاند کے نیٹ ورک کی درخواست',
      what_happened: 'ایک کمپنی نے پیر کو امریکی حکومت سے چاند کے قریب نیٹ ورک کی اجازت مانگی۔',
      conflicting_reports: 'رپورٹس کے مطابق مظاہروں میں 17 افراد ہلاک ہوئے۔',
      reading: ['کمپنی نے درخواست دی۔'],
    },
  };
  const { stories, refused } = write(both, {
    articles: [
      {
        ...reports[0],
        title: 'A company asks the American government for a moon network',
        text: '17 people died in protests.',
      },
    ],
  });
  assert.deepEqual(refused, []);
  assert.deepEqual(
    [stories[0].english.conflicting_reports, stories[0].urdu.conflicting_reports],
    [null, null],
  );
});

test('three hundred stories are compared quickly', () => {
  const many = Array.from({ length: 300 }, (_, i) =>
    story(
      ['pakistan', 'world', 'sport'][i % 3],
      `Report ${i} about topic${i % 90} in city${i % 40}`,
      `The office of topic${i % 90} gave ${i + 11} new facts about city${i % 40} and item${i % 70} on Monday.`,
    ),
  );
  const started = Date.now();
  build(many);
  assert.ok(Date.now() - started < 5000, `${Date.now() - started} ms`);
});
