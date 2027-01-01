// The nine points of January 1, third part: large Urdu amounts, numbers of deaths, "What changed",
// the first story, totals of other stories, links, Kashmir and repeated headlines.
// Most texts are the real examples of the owner.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { storyRequests } from '../../../src/ai/ai-request.js';
import { deathCounts, hasOtherDeaths, higherDeaths } from '../../../src/ai/writing-deaths.js';
import { validateWriting } from '../../../src/ai/writing-validation.js';
import { buildEdition } from '../../../src/editions/build-edition.js';
import { sortedStories } from '../../../src/editions/candidates.js';
import { planEdition } from '../../../src/editions/edition-plan.js';
import { planJoins } from '../../../src/editions/joins.js';
import { isMajorLoss } from '../../../src/editions/rank.js';
import { chooseStoriesToWrite } from '../../../src/editions/texts.js';
import { renderEmail } from '../../../src/email/email-render.js';
import { removeRepeatedEvents } from '../../../src/matching/match.js';
import { operationPlacesIn } from '../../../src/places/operation-place.js';
import { isPlaceInPakistan, kashmirNameIn } from '../../../src/places/pakistan.js';
import { placeOfStory } from '../../../src/places/story-place.js';
import { inventedNumbers, numbersIn, unequalNumbers } from '../../../src/text/check-text.js';

const NOW = Date.parse('2027-01-01T05:00:00Z'); // 10:00 in Pakistan
const HOUR = 3600000;
const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
const settings = JSON.parse(read('config/settings.json'));
const prompt = read('prompts/editor.md');

const finished = (story_id, headline, over = {}) => ({
  story_id,
  version_id: story_id,
  category: 'pakistan',
  importance: 6,
  is_ai: true,
  published_ms: NOW - HOUR,
  country: null,
  world_region: null,
  topic: 'security',
  coverage: [{ source_id: `s${story_id}`, name: `S${story_id}`, is_major: true }],
  sources: [{ name: `S${story_id}`, url: `https://x.example/${story_id}` }],
  content_en: { headline, what_happened: over.text ?? `${headline}.` },
  content_ur: over.urdu ? { headline: over.urdu, what_happened: `${over.urdu}۔` } : null,
  ...over,
});
const idsOf = (stories) => stories.map((story) => story.story_id);

test('1. "6 ہزار 532 ارب" is one amount', () => {
  const urdu = '6 ہزار 532 ارب روپے';
  assert.deepEqual(numbersIn(urdu), [6, 6000, 532, 532e9, 6532e9]);
  assert.ok(numbersIn('7 ہزار 22 ارب').includes(7022e9));
  assert.ok(numbersIn('ایک ہزار 200 ارب').includes(1200e9));
  assert.ok(numbersIn('6 thousand 532 billion rupees').includes(6532e9));
  const known = numbersIn(urdu);
  for (const text of ['6.532 trillion rupees', '6,532 billion rupees', urdu])
    assert.deepEqual(inventedNumbers(text, known), [], text);
  assert.deepEqual(inventedNumbers('7.532 trillion rupees', known), [7.532e12]);
  // The other way round: a wrong Urdu amount for a correct English one.
  const english = numbersIn('The target is 6.532 trillion rupees');
  assert.deepEqual(inventedNumbers(urdu, english), []);
  assert.deepEqual(inventedNumbers('7 ہزار 532 ارب', english), [7532e9]);
  assert.deepEqual(unequalNumbers('a target of Rs6,532 billion', `ہدف ${urdu}`), []);
  // As before.
  assert.ok(numbersIn('18 ارب 85 کروڑ').includes(18.85e9));
  assert.ok(numbersIn('1 کھرب 22 ارب 69 کروڑ').includes(122.69e9));
  assert.ok(numbersIn('2 ہزار 500 افراد').includes(2500));
  // Two amounts of a list stay apart.
  assert.ok(!numbersIn('10 ہزار، 5 لاکھ').includes(10005e5));
});

test('2. an age, a date or an injured person is not a death, and number words are read', () => {
  for (const text of [
    '13 سالہ لڑکا جاں بحق',
    '۱۳ سالہ لڑکا جاں بحق',
    'دو سالہ بچی جاں بحق',
    '14 سال کا لڑکا ہلاک',
    '13-year-old boy killed in Karachi',
    'Two-year-old girl killed by stray bullet',
    'Boy, 13, killed in Karachi',
    'Boy aged 13 killed',
    'Blast of 12 March 2019 killed many',
    'سال نو کے موقع پر فائرنگ، ایک شخص جاں بحق',
    'دو دھماکوں میں متعدد ہلاک',
  ])
    assert.deepEqual(deathCounts(text), [], text);
  for (const [text, number] of [
    ['Two children killed, 23 injured', 2],
    ['23 injured, two children killed', 2],
    ['Roof collapse kills three in Lahore', 3],
    ['Ten dead in bus crash', 10],
    ['دو بچے جاں بحق، 26 زخمی', 2],
    ['26 زخمی، دو بچے جاں بحق', 2],
    ['نو افراد ہلاک', 9],
    ['چار اہلکار شہید', 4],
    ['دو بچوں سمیت چھ افراد جاں بحق', 6],
    ['18 soldiers killed in Noshki', 18],
    ['مقبوضہ کشمیر میں 25 افراد ہلاک', 25],
  ])
    assert.deepEqual(deathCounts(text), [number], text);
  // A part is not the total.
  assert.deepEqual(deathCounts('Father and two children killed'), []);
  assert.deepEqual(deathCounts('باپ اور دو بچے جاں بحق'), []);
  // The same rule for the first story of the email.
  const boy = { content_en: { headline: 'Boy, 13, killed in Karachi', what_happened: '' } };
  assert.equal(isMajorLoss(boy), false);
});

test('2. "Reports differ" needs two different numbers for the same event and place', () => {
  const story = { deaths: 2, place: { english: 'Karachi', urdu: 'کراچی' }, higher_deaths: null };
  const shorts = (conflicting_reports = null) => [
    {
      headline: 'Two children killed in Karachi firing',
      what_happened: '2 children were killed in firing in Karachi.',
      conflicting_reports,
    },
    {
      headline: 'کراچی میں فائرنگ سے 2 بچے جاں بحق',
      what_happened: 'کراچی میں فائرنگ سے 2 بچے جاں بحق ہوئے۔',
      conflicting_reports: null,
    },
  ];
  const report = (title) => ({
    source: 'Aaj',
    title,
    text: '',
    language: 'en',
    published_ms: NOW,
  });
  const higher = (title) => higherDeaths(story, shorts(), { articles: [report(title)] });
  assert.equal(higher('کراچی میں فائرنگ سے 13 سالہ لڑکا جاں بحق'), null, 'an age');
  assert.equal(higher('کراچی: فائرنگ سے دو بچے جاں بحق، 26 زخمی'), null, 'the same number');
  assert.equal(higher('Three children killed in Karachi firing').number, 3);
  assert.equal(higher('Three children killed in Lahore firing'), null, 'another place');
  const isWrong = (text, ...titles) => hasOtherDeaths(story, shorts(text), titles.map(report));
  const three = 'Three children killed in Karachi firing';
  assert.equal(isWrong('Aaj reports 3 deaths.', three), false);
  assert.equal(isWrong('Aaj reports three children killed.', three), false);
  assert.equal(isWrong('Aaj reports 3 deaths.'), true);
  assert.equal(isWrong('Geo reports 2 deaths, while Aaj gives no number.', three), true);
  assert.equal(isWrong('Aaj does not mention a number of deaths.'), true);
  assert.equal(isWrong('Aaj reports 2 deaths.'), true, 'no difference');
  assert.equal(isWrong('Police blame robbers, while the family blames a neighbour.'), false);
});

const write = (answer, { previous, title, snippet }) => {
  const requests = storyRequests([
    {
      story_id: 1,
      previous,
      category: 'pakistan',
      articles: [
        {
          id: 1,
          source_id: 'geo',
          source_name: 'Geo News',
          ai_mode: 'full',
          language: 'en',
          title,
          snippet,
          published_ms: NOW,
        },
      ],
    },
  ]);
  const story = {
    story_ref: 1,
    section: 'pakistan',
    kind: 'event',
    deaths: null,
    claim_by: null,
    claim_about: null,
    place: null,
    names: [],
    ...answer,
  };
  const { stories, refused } = validateWriting(JSON.stringify({ stories: [story] }), requests, {
    isLastTry: true,
  });
  assert.deepEqual(refused, []);
  return stories[0].what_changed;
};

test('3. "What changed" is about the event of the story', () => {
  const text = (headline, what_happened) => ({ headline, what_happened, reading: [what_happened] });
  const changed = (what_changed) =>
    write(
      {
        what_changed,
        names: [{ english: 'Shehbaz Sharif', urdu: 'شہباز شریف' }],
        english: text(
          'PM launches Bano Shaheen programme',
          'Prime Minister Shehbaz Sharif launched the Bano Shaheen scholarship programme for girls.',
        ),
        urdu: text(
          'وزیراعظم نے بنو شاہین پروگرام کا آغاز کر دیا',
          'وزیراعظم شہباز شریف نے لڑکیوں کے لیے بنو شاہین اسکالرشپ پروگرام کا آغاز کیا۔',
        ),
      },
      {
        previous: { headline: 'PM to launch programme', what_happened: 'It is for girls.' },
        title: 'PM launches Bano Shaheen programme',
        snippet:
          'Prime Minister Shehbaz Sharif launched scholarships. Industries get power at 25.20 rupees per unit.',
      },
    );
  for (const other of [
    'Electricity will be provided to industries at 25.20 rupees per unit.',
    'Prime Minister Shehbaz Sharif announced that electricity will be provided to industries in Pakistan at 25.20 rupees per unit.',
  ])
    assert.equal(changed(other), null, other);
  for (const own of ['Girls can now apply for the scholarships.', 'The programme was launched.'])
    assert.equal(changed(own), own);

  const avalanche = write(
    {
      what_changed: 'Death toll rises from 25 to 60.',
      deaths: 60,
      english: text('60 dead in Kashmir avalanche', 'An avalanche in Kashmir left 60 people dead.'),
      urdu: text(
        'کشمیر میں برفانی تودے سے 60 ہلاک',
        'کشمیر میں برفانی تودے سے 60 افراد ہلاک ہوئے۔',
      ),
    },
    {
      previous: { headline: '25 dead in Kashmir avalanche', what_happened: '25 people died.' },
      title: '60 dead in Kashmir avalanche',
      snippet: 'An avalanche in Kashmir left 60 people dead.',
    },
  );
  assert.equal(avalanche, 'Death toll rises from 25 to 60.');
  assert.match(prompt, /never another announcement of the same person or from the same speech/);
});

test('3. a "What changed" that repeats the headline is not shown, but the story stays an update', () => {
  const email = (headline, what_changed) =>
    renderEmail(
      {
        date: '2027-01-01',
        slot: '10:00',
        is_test: false,
        categories: [{ id: 'pakistan', name_en: 'Pakistan', name_ur: 'پاکستان' }],
        headlines: [],
        poem: null,
        stories: [
          {
            category: 'pakistan',
            is_update: true,
            is_ai: true,
            what_changed,
            en: { headline, what_happened: 'The court gave its reasons on Friday.' },
            ur: null,
            published_ms: NOW,
            sources: [{ name: 'Geo', url: 'https://x.example/1' }],
          },
        ],
      },
      read('templates/newsletter.html'),
    );
  const repeated = email('Court rejects appeal of former mayor', 'The court rejected the appeal.');
  for (const part of [repeated.html, repeated.text]) {
    assert.doesNotMatch(part, /What changed/);
    assert.match(part, /UPDATE/);
  }
  const counted = email('Death toll rises to 60', 'Death toll rises from 25 to 60.');
  assert.match(counted.html, /What changed:<\/b> Death toll rises from 25 to 60/);
  assert.match(counted.text, /What changed: /);
});

const plan = (stories, options = {}) =>
  planEdition(stories, { settings, nowMs: NOW, slot: '10:00', ...options }).chosen;
const LOSS = '18 soldiers killed in attack on Noshki post';

test('4. the most important story leads, also when another one is newer', () => {
  const evening = finished(1, LOSS, {
    importance: 9,
    published_ms: Date.parse('2026-12-31T15:52:00Z'),
  });
  const fresh = finished(2, 'Talks on ceasefire end in Cairo', {
    category: 'world',
    importance: 8,
    published_ms: NOW - HOUR / 2,
  });
  assert.equal(plan([evening, fresh])[0].story_id, 1);
  // Equal importance: many deaths first, then the normal score.
  assert.equal(plan([{ ...evening, importance: 8 }, fresh])[0].story_id, 1);
  const older = finished(3, 'Parliament elects a new speaker', {
    importance: 8,
    published_ms: NOW - 9 * HOUR,
  });
  assert.equal(plan([older, fresh])[0].story_id, 2);
  // The rule for trade and policy stays, with its margin of one point.
  const tariff = { ...older, content_en: { headline: 'US raises tariffs', what_happened: 'Yes.' } };
  assert.equal(
    plan([
      { ...tariff, importance: 9 },
      { ...evening, importance: 8 },
    ])[0].story_id,
    1,
  );
  assert.equal(
    plan([
      { ...tariff, importance: 9 },
      { ...evening, importance: 7 },
    ])[0].story_id,
    3,
  );
  // A day without any large story, and the order of the others.
  const small = [4, 5, 6].map((id) =>
    finished(id, `Town ${id} opens a library`, { importance: 5, published_ms: NOW - id * HOUR }),
  );
  assert.deepEqual(idsOf(plan(small)), [4, 5, 6]);
  assert.deepEqual(plan([]), []);
});

test('4. a story leads two emails in a row only with a new number of deaths or a new result', () => {
  const lead = (headline, over) =>
    finished(1, headline, {
      importance: 9,
      was_sent: true,
      what_changed: 'The army gave more details.',
      ...over,
    });
  const next = finished(2, 'Parliament elects a new speaker', { importance: 7 });
  const lastLead = { story_id: 1, content_en: { headline: LOSS, what_happened: `${LOSS}.` } };
  const first = (story, others = [next]) => plan([story, ...others], { lastLead })[0].story_id;
  const same = lead('Army gives details of the attack on Noshki post that killed 18 soldiers');
  assert.equal(first(same), 2);
  assert.deepEqual(idsOf(plan([same, next], { lastLead })).sort(), [1, 2], 'it is still shown');
  assert.equal(plan([same, next])[0].story_id, 1, 'without an earlier email');
  assert.equal(first(lead('21 soldiers killed in attack on Noshki post')), 1);
  assert.equal(first(lead('Attackers of Noshki post that killed 18 soldiers arrested')), 1);
  // The count of the soldiers was in the last text already, and "ہو رہا ہے" is no release.
  const urdu = { content_en: null, content_ur: { headline: 'نوشکی میں آپریشن ہو رہا ہے' } };
  assert.equal(first(lead('', urdu)), 2);
  assert.equal(first(same, []), 1, 'the only story');
  // A decision about trade does not bring the same story back.
  const tariff = finished(3, 'US raises tariffs on cars', { importance: 9 });
  assert.equal(first(same, [tariff]), 3);
  // The same choice before the stories are written and when the email is built.
  const built = buildEdition({
    stories: [same, next],
    headlines: [],
    nowMs: NOW,
    slot: '10:00',
    settings,
    lastLead,
  });
  assert.equal(built.chosen[0].story_id, 2);
  const waiting = [same, next].map((story) => ({
    ...story,
    headline: story.content_en.headline,
    content_en: null,
    articles: [
      { id: story.story_id, ai_mode: 'full', language: 'en', title: story.content_en.headline },
    ],
  }));
  const [written] = chooseStoriesToWrite({
    waiting,
    ready: [],
    nowMs: NOW,
    slot: '10:00',
    settings,
    lastLead,
  });
  assert.deepEqual([written.story_id, written.is_lead], [2, true]);
});

const NOSHKI = finished(1, '18 soldiers martyred, 23 militants killed in Noshki', {
  urdu: 'نوشکی میں 18 جوان شہید، 23 دہشت گرد ہلاک',
  importance: 8,
});
const KP = finished(2, 'Five soldiers martyred, 22 militants killed in KP operations', {
  urdu: 'خیبرپختونخوا میں 5 جوان شہید، 22 دہشت گرد ہلاک',
});
const TOTAL = finished(
  3,
  '23 security personnel martyred and 45 terrorists killed in KP and Balochistan',
  { urdu: 'خیبرپختونخوا اور بلوچستان میں 23 اہلکار شہید، 45 دہشت گرد ہلاک', importance: 9 },
);
const build = (stories, headlines = []) =>
  buildEdition({ stories, headlines, nowMs: NOW, slot: '10:00', settings });

test('5. a story that is only the total of other stories is left out', () => {
  const reasonOf = ({ left_out }) =>
    left_out.find(({ story }) => story.story_id === 3)?.reason ?? null;
  const withTotal = build([NOSHKI, TOTAL]);
  assert.deepEqual(idsOf(withTotal.chosen), [1]);
  assert.equal(reasonOf(withTotal), 'only a total of other stories');
  assert.equal(withTotal.chosen[0].sources.length, 1, 'its links and numbers are not added');
  assert.deepEqual(idsOf(build([NOSHKI, KP, TOTAL]).chosen), [1, 2]);
  const inUrdu = [NOSHKI, TOTAL].map((story) => ({ ...story, content_en: null }));
  assert.deepEqual(idsOf(build(inUrdu).chosen), [1]);
  // KP alone is a story of its own, and a total without the single stories stays.
  assert.deepEqual(idsOf(build([NOSHKI, KP]).chosen), [1, 2]);
  assert.deepEqual(idsOf(build([TOTAL]).chosen), [3]);
  const old = { ...NOSHKI, importance: 9, published_ms: NOW - 23 * HOUR };
  const fresh = { ...TOTAL, published_ms: NOW + 2 * HOUR };
  assert.equal(build([old, fresh]).chosen.length, 2, 'more than 24 hours apart');
});

const link = (id, source_name, title, over = {}) => ({
  id,
  story_id: 1,
  source_id: source_name,
  publisher: source_name,
  source_name,
  title,
  language: 'en',
  trust_weight: 1,
  published_ms: NOW - HOUR,
  url: `https://x.example/link-${id}`,
  ...over,
});
const LINKS = [
  link(11, 'Business Recorder', 'Five soldiers martyred, 22 terrorists killed in KP operations'),
  link(12, 'The Express Tribune', 'Five soldiers martyred, 22 terrorists killed in K-P operations'),
  link(13, 'NDTV', '18 Pak Army troops killed in clashes with Baloch rebels near Afghan border'),
];

test('6. a stored link about another event is not shown', () => {
  for (const name of ['KP', 'K-P', 'K P'])
    assert.deepEqual([...operationPlacesIn(`22 killed in ${name} operations`).provinces], ['kp']);
  assert.equal(operationPlacesIn('K P Sharma Oli meets troops').provinces.size, 0);
  const namesOf = (story) => story.read_also.map(({ name }) => name);
  const [english] = build([NOSHKI], LINKS).chosen;
  assert.deepEqual(namesOf(english), ['NDTV']);
  const [urdu] = build([{ ...NOSHKI, content_en: null }], LINKS).chosen;
  assert.deepEqual(namesOf(urdu), ['NDTV']);
  const ofKp = LINKS.map((item) => ({ ...item, story_id: 2 }));
  const [kp] = build([KP], ofKp).chosen;
  assert.deepEqual(namesOf(kp).sort(), ['Business Recorder', 'The Express Tribune']);
  // The place can be only in the short version.
  const inText = finished(1, '18 soldiers killed in attack on army post', {
    text: 'Militants attacked an army post in Noshki, Balochistan.',
  });
  assert.deepEqual(namesOf(build([inText], LINKS).chosen[0]), ['NDTV']);
});

test('7. occupied Kashmir is not a place in Pakistan', () => {
  const at = (english, urdu, headline, over = {}) => {
    const { category, country, world_region } = placeOfStory({
      category: 'pakistan',
      country: 'Pakistan',
      world_region: 'south-asia',
      is_ai: true,
      content_en: { headline, what_happened: `${headline}.`, place: english },
      content_ur: urdu ? { headline: 'خبر', what_happened: 'خبر۔', place: urdu } : null,
      ...over,
    });
    return [category, country, world_region];
  };
  for (const [name, shown] of [
    ['occupied Kashmir', 'Occupied Kashmir'],
    ['Indian-occupied Kashmir', 'Indian-occupied Kashmir'],
    ['held Kashmir', 'Held Kashmir'],
    ['IIOJK', 'IIOJK'],
    ['IOJK', 'IOJK'],
    ['IOK', 'IOK'],
    ['Indian-administered Kashmir', 'Indian-administered Kashmir'],
  ]) {
    assert.equal(isPlaceInPakistan(name), false, name);
    const headline = `Avalanche kills 25 in ${name}`;
    assert.deepEqual(at(`GG Sheikh, ${name}`, null, headline), ['world', shown, 'south-asia']);
    assert.deepEqual(at(null, null, headline), ['world', shown, 'south-asia'], 'from the headline');
  }
  for (const [name, shown] of [
    ['مقبوضہ کشمیر', 'Occupied Kashmir'],
    ['مقبوضہ جموں', 'Occupied Kashmir'],
    ['بھارت کے زیر انتظام کشمیر', 'Indian-administered Kashmir'],
  ]) {
    assert.equal(isPlaceInPakistan(name), false, name);
    const urdu = { headline: `${name} میں 25 ہلاک`, what_happened: 'برف باری ہوئی۔' };
    assert.deepEqual(at(null, null, '', { content_en: null, content_ur: urdu }), [
      'world',
      shown,
      'south-asia',
    ]);
  }
  for (const name of [
    'Azad Kashmir',
    'Muzaffarabad, Azad Jammu and Kashmir',
    'Muzaffarabad',
    'Mirpur',
    'Gilgit-Baltistan',
    'آزاد کشمیر',
    'آزاد جموں و کشمیر',
  ]) {
    assert.equal(isPlaceInPakistan(name), true, name);
    assert.equal(at(name, null, 'Snow closes roads')[0], 'pakistan', name);
  }
  // Pakistan takes part.
  assert.equal(
    at('Islamabad', null, 'Pakistan condemns killings in occupied Kashmir')[0],
    'pakistan',
  );
  assert.equal(at(null, null, 'FO rejects Indian claims on IIOJK')[0], 'pakistan');
  assert.equal(at('occupied Kashmir', null, 'PM Shehbaz condemns killings')[0], 'pakistan');
  for (const other of ['City held Kashmir Day rally', 'Snow in Pakistan-administered Kashmir'])
    assert.equal(kashmirNameIn(other), null, other);
  assert.equal(at('Lahore', null, 'City held Kashmir Solidarity Day rally')[0], 'pakistan');
  // Gemini sorts the title into Pakistan, and the code corrects it before the text is written.
  const title = 'Heavy snowfall kills 25 in Indian-occupied Kashmir, over 1,000 rescued';
  const [sorted] = sortedStories(
    [{ id: 1, title, snippet: '', article_ids: [1], full_article_ids: [1] }],
    [{ article_ids: [1], category: 'pakistan', importance: 7, status: 'new', country: 'Pakistan' }],
  );
  assert.deepEqual(
    [sorted.category, sorted.country, sorted.world_region],
    ['world', 'Indian-occupied Kashmir', 'south-asia'],
  );
  assert.match(prompt, /بھارت کے زیر انتظام کشمیر/);
});

test('8. two statements about one plan are one story, the newest first', () => {
  const statements = [
    ['Trump considers new military strikes against Iran', '2026-12-31T16:00:00Z'],
    ['Trump says no immediate military plans against Iran', '2027-01-01T04:36:00Z'],
  ].map(([headline, time], index) => ({
    story_id: index + 1,
    headline,
    state: index === 0 ? 'ready' : 'waiting',
    importance: 8,
    category: 'world',
    published_ms: Date.parse(time),
  }));
  const { joins } = planJoins([{ relation: 'same', story_ids: [1, 2] }], statements);
  assert.deepEqual([joins[0].keep, joins[0].drop, joins[0].rewrite], [1, [2], true]);
  const part = (name) => prompt.split(/^## /m).find((text) => text.startsWith(name));
  assert.match(part('Joining'), /newer statement of the same person about the same plan/);
  assert.match(part('Writing'), /newest statement is the headline/);
  assert.match(part('Sorting'), /sunrises?.*at most 3/);
  assert.match(part('Sorting'), /celebration with deaths, injuries or arrests is news/);
  assert.match(part('Writing'), /compare each noun/);
});

test('8. "More headlines" has one line of a publisher about one event', () => {
  // Real titles of NPR, 30 December to 1 January.
  const npr = (id, title, publisher = 'npr') => ({ id, title, publisher, snippet: '' });
  const left = (...titles) =>
    removeRepeatedEvents(titles.map((title, index) => npr(index + 1, title))).map(({ id }) => id);
  const approves =
    "Federal planning panel approves Trump's D.C. golf course plans, but legal hurdles remain";
  const votes = "A federal planning panel holds a New Year's Eve vote on Trump's D.C. projects";
  assert.deepEqual(left(approves, votes), [1]);
  assert.deepEqual(left(votes, approves), [1]);
  assert.deepEqual(
    left(
      "Trump promises a 'free Cuba' at meeting of Latin American allies",
      "Red Cross deal renews scrutiny over Trump's presidential library foundation donations",
    ),
    [1, 2],
  );
  assert.deepEqual(
    left(
      "Texas Landowners push back against the Trump administration's border wall plans",
      'How the social safety net has shrunk under Trump',
      approves,
    ),
    [1, 2, 3],
  );
  // Two markets with the same words.
  assert.deepEqual(
    left(
      'Palm set for annual gain on El Niño risks, Indonesia biodiesel mandate',
      'Chicago soybeans, wheat and corn set for annual gains',
    ),
    [1, 2],
  );
});
