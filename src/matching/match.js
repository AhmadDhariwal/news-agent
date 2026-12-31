// Finds texts about the same event in code only. Restricted headlines are compared here and never
// sent to AI.
// When the evidence is not strong, the answer is "not the same".
import { allCountries, countriesIn, readCountries } from '../places/countries.js';
import { extractDirections, extractNumbers } from './dedupe.js';
import { normalizeTitle } from '../text/normalize.js';

const COMMON_WORDS = new Set(
  (
    'the a an in on of to for is are was were be been being it its this that these those by at as and or with from has have had will would could should can may might about into over after ' +
    'before amid during under between against than then says say said tells told new latest live update updates news report reports video watch why how what who when where his her their our your ' +
    'he she they we you i not no more most just still also out up down off all his man men people person country world day days year years week month today yesterday first last two one three ' +
    'کی کے کا کو میں نے سے پر ہے ہیں تھا تھی تھے اور یہ وہ اس ان کہ بھی ہو ہوا ہوئی ہوئے کر کیا گیا گئی گئے گا گی گے نہیں ایک دو تین تک جب تو ہی کوئی کچھ لیے ساتھ بعد پہلے خلاف دیا دی دے رہا رہی رہے والے والی والا جا نئی نیا نئے آج باری'
  ).split(' '),
);

/**
 * Words with the same meaning get one name. Causes of deaths are kept apart, because they show
 * different events.
 */
const CONCEPTS = /** @type {Record<string, string>} */ (
  Object.fromEntries(
    Object.entries({
      kill: 'kill kills killed killing dead die dies died death deaths toll fatalities fatality ہلاک جاں ہلاکتیں ہلاکتوں اموات شہید',
      injure: 'injure injured injures injuries injury wounded hurt زخمی',
      'cause:violence':
        'shot shoot shooting gunfire gunmen gunman violence clash clashes militant militants ambush firing فائرنگ تشدد جھڑپ جھڑپیں مسلح',
      'cause:accident':
        'accident crash crashes crashed collision collides overturns derail derails derailed حادثہ حادثے ٹکر',
      'cause:fire': 'fire blaze inferno آگ آتشزدگی',
      'cause:weather':
        'flood floods flooding rain rains storm snow snowfall blizzard cyclone hurricane tornado avalanche landslide heatwave سیلاب بارش بارشوں طوفان برفباری avalanches landslides snows snowstorm برف برفانی تودہ تودے',
      'cause:blast': 'blast blasts bomb bombing explosion explosions دھماکا دھماکہ دھماکے بم',
      'cause:quake': 'earthquake quake tremor tremors زلزلہ زلزلے',
      'cause:collapse': 'collapse collapses collapsed منہدم',
      // Two different goods can change by the same amount on one day.
      'subject:gold': 'gold سونا سونے',
      'subject:silver': 'silver چاندی',
      'subject:petrol': 'petrol gasoline پیٹرول پٹرول',
      'subject:diesel': 'diesel ڈیزل',
      'subject:currency': 'dollar rupee ڈالر روپیہ',
      'subject:shares': 'stocks shares kse psx حصص اسٹاک',
      child: 'child children kid kids بچوں بچے بچہ',
      porn: 'porn pornography pornographic فحش',
      couple: 'couple جوڑا جوڑے',
      soldier: 'soldier soldiers troops فوجی فوجیوں',
      tourist: 'tourist tourists سیاح سیاحوں',
      arrest: 'arrest arrests arrested گرفتار گرفتاری',
      missile: 'missile missiles میزائل',
      drone: 'drone drones ڈرون',
      election: 'election elections polls انتخابات الیکشن',
      ship: 'ship ships vessel tanker جہاز ٹینکر',
      'place:kashmir': 'kashmir kashmirs srinagar کشمیر سرینگر',
      'place:gilgit': 'gilgit گلگت',
      'place:karachi': 'karachi karachis کراچی',
      'place:lahore': 'lahore lahores لاہور',
      'place:peshawar': 'peshawar پشاور',
      'place:quetta': 'quetta کوئٹہ',
      'place:punjab': 'punjab punjabs پنجاب',
      'place:sindh': 'sindh sindhs سندھ',
      'place:balochistan': 'balochistan balochistans بلوچستان',
      'place:kp': 'khyber خیبر پختونخوا',
      'place:himalaya': 'himalaya himalayas himalayan ہمالیہ ہمالیائی',
      'place:delhi': 'delhi دہلی',
      'place:mumbai': 'mumbai ممبئی',
      strike:
        'strike strikes airstrike airstrikes attack attacks attacked raid raids حملہ حملے حملوں',
      president: 'president presidential صدر',
      minister: 'minister pm premier وزیراعظم وزیر',
      court: 'court courts judge supreme عدالت عدالتی ہائیکورٹ',
    }).flatMap(([concept, words]) => words.split(' ').map((word) => [word, concept])),
  )
);

/** True for a meaning that is known in both languages, such as "arrest". @param {string} concept */
export const isKnownConcept = (concept) => KNOWN_CONCEPTS.has(concept);
const KNOWN_CONCEPTS = new Set(Object.values(CONCEPTS));

const COUNTRY_IDS = new Set(allCountries().map(({ id }) => id));

/**
 * Countries and known places in a text, such as "cuba" or "karachi".
 * @param {string} text
 * @returns {string[]}
 */
export const placesOf = (text) =>
  [...conceptsOf(text)]
    .filter((concept) => COUNTRY_IDS.has(concept) || concept.startsWith('place:'))
    .map((concept) => concept.replace('place:', ''));

const YEAR = /^(?:19|20)\d\d$/;

/**
 * The meaningful words of a text, with one name for words of the same meaning.
 * @param {string} text
 * @returns {Set<string>}
 */
export function conceptsOf(text) {
  // A country has one name for itself, its people and its capital. "us" that is left over is only a
  // word.
  const { words: all, mentions, used } = readCountries(text);
  const words = normalizeTitle(all.filter((_, index) => !used.has(index)).join(' '))
    .split(' ')
    .filter((word) => word && word !== 'us' && !COMMON_WORDS.has(word) && !/^\d+$/.test(word));
  return new Set([
    ...mentions.map(({ id }) => id),
    ...words.map(
      (word) =>
        CONCEPTS[word] ??
        (/^[a-z]+$/.test(word)
          ? word.replace(/(?:ies)$/, 'y').replace(/(?<=[a-z]{3})(?:ing|ed|es|s)$/, '')
          : word),
    ),
  ]);
}

const URDU_SOUNDS = /** @type {Record<string, string>} */ ({
  ب: 'b',
  پ: 'p',
  ت: 't',
  ٹ: 't',
  ط: 't',
  ث: 's',
  س: 's',
  ص: 's',
  ش: 's',
  ج: 'j',
  چ: 'c',
  خ: 'k',
  ک: 'k',
  ق: 'k',
  د: 'd',
  ڈ: 'd',
  ذ: 'z',
  ز: 'z',
  ژ: 'z',
  ض: 'z',
  ظ: 'z',
  ر: 'r',
  ڑ: 'r',
  غ: 'g',
  گ: 'g',
  ف: 'f',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ں: 'n',
});
const single = (/** @type {string} */ sounds) => sounds.replace(/(.)\1+/g, '$1');

/** The consonants of a name, so "Jaipur" and "جے پور" become equal. @param {string} word */
function soundsOf(word) {
  if (/\p{Script=Arabic}/u.test(word))
    return single(
      Array.from(word)
        .map((letter) => URDU_SOUNDS[letter] ?? '')
        .join(''),
    );
  return single(
    word
      .toLowerCase()
      .replace(/ch/g, '1')
      .replace(/ph/g, 'f')
      .replace(/c(?=[eiy])/g, 's')
      .replace(/[cq]/g, 'k')
      .replace(/x/g, 'ks')
      .replace(/1/g, 'c')
      .replace(/[^bcdfgjklmnprstz]/g, ''),
  );
}

/** The sounds of all words in an Urdu text, also of two words together. @param {string} urdu */
function soundsIn(urdu) {
  const words = normalizeTitle(urdu).split(' ');
  return new Set(
    [
      ...words.filter((word) => !COMMON_WORDS.has(word)),
      ...words.slice(1).map((word, index) => words[index] + word),
    ].map(soundsOf),
  );
}

/**
 * Names in an English text, each with its sounds.
 * @param {string} english
 * @returns {Array<[string, string]>}
 */
function namesIn(english) {
  const names = (english.match(/\b[A-Z][a-z]{3,}\b/g) ?? [])
    .map((word) => word.toLowerCase())
    .filter(
      (word) =>
        !COMMON_WORDS.has(word) &&
        !CONCEPTS[word] &&
        countriesIn(word[0].toUpperCase() + word.slice(1)).length === 0,
    );
  return [...new Set(names)]
    .map((name) => /** @type {[string, string]} */ ([name, soundsOf(name)]))
    .filter(([, sounds]) => sounds.length >= 3);
}

/**
 * True when an English and an Urdu text have a name with the same sounds.
 * @param {string} english
 * @param {string} urdu
 */
export function sharesName(english, urdu) {
  const sounds = soundsIn(urdu);
  return namesIn(english).some(([, sound]) => sounds.has(sound));
}

/**
 * How many letters two words share in the same order, from 0 to 1.
 * @param {string} left
 * @param {string} right
 */
function alike(left, right) {
  if (!left || !right) return 0;
  let row = Array(right.length + 1).fill(0);
  for (const letter of left) {
    const next = [0];
    for (let i = 0; i < right.length; i += 1)
      next.push(right[i] === letter ? row[i] + 1 : Math.max(next[i], row[i + 1]));
    row = next;
  }
  return (2 * row[right.length]) / (left.length + right.length);
}

// The name of an office or a group is translated, so its sounds say nothing.
const GROUP_WORD =
  /\b(?:ministry|minister|council|committee|commission|court|crescent|cross|nations|union|party|movement|league|front|army|force|forces|guard|police|department|agency|authority|office|bank|board|house|company|group|university|institute|federation|association|organi[sz]ation|cup|championship|airport|street|road|river|sea|bay|state|province|district|north|south|east|west|new|central|national|international|federal|supreme|high)\b/i;

/**
 * True when both languages name two different people, such as "Tzachi Hanegbi" and "نیتزان الون".
 * Only names of two or more
 * words are compared, because one word is often translated.
 * @param {string} english
 * @param {string} urdu
 */
export function areOtherNames(english, urdu) {
  const words = english.trim().split(/\s+/);
  if (
    words.length < 2 ||
    GROUP_WORD.test(english) ||
    !words.every((word) => /^\p{Lu}[\p{L}'’.-]+$/u.test(word)) ||
    words.some((word) => CONCEPTS[word.toLowerCase()]) ||
    countriesIn(english).length > 0
  )
    return false;
  const [left, right] = [words, normalizeTitle(urdu).split(' ')].map((list) =>
    list.map(soundsOf).filter((sounds) => sounds.length > 1),
  );
  if (left.length < 2 || right.length < 2) return false;
  return (
    alike(left.join(''), right.join('')) < 0.6 &&
    left.every((one) => right.every((other) => alike(one, other) < 0.6))
  );
}

/**
 * Reads each text only once. A run compares hundreds of headlines with every story, and n8n stops a
 * Code node that is busy for too long.
 * @template T @param {(text: string) => T} read @returns {(text: string) => T}
 */
function readOnce(read) {
  /** @type {Map<string, T>} */
  const known = new Map();
  return (text) => {
    if (!known.has(text)) known.set(text, read(text));
    return /** @type {T} */ (known.get(text));
  };
}

/**
 * @typedef {{ concepts: Set<string>, numbers: Set<string>, directions: Set<string>,
 *   isUrdu: boolean }} Fingerprint
 */

/** @param {string} text @returns {Fingerprint} */
function fingerprint(text) {
  return {
    concepts: conceptsOf(text),
    numbers: new Set(extractNumbers(text).filter((number) => !YEAR.test(number))),
    directions: new Set(extractDirections(text).filter((tag) => tag === 'up' || tag === 'down')),
    isUrdu: /\p{Script=Arabic}/u.test(text),
  };
}

const shared = (/** @type {Set<string>} */ a, /** @type {Set<string>} */ b) =>
  [...a].filter((item) => b.has(item));
const isDisjoint = (/** @type {Set<string>} */ a, /** @type {Set<string>} */ b) =>
  a.size > 0 && b.size > 0 && shared(a, b).length === 0;
const causesOf = (/** @type {Set<string>} */ concepts) =>
  new Set([...concepts].filter((concept) => concept.startsWith('cause:')));
const subjectsOf = (/** @type {Set<string>} */ concepts) =>
  new Set([...concepts].filter((concept) => concept.startsWith('subject:')));

/**
 * Makes a comparison that knows which words are rare today. "Cuba" proves little on a day with
 * twenty stories about Cuba.
 * @param {string[]} pool All titles of today.
 */
export function createMatcher(pool) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  const unique = [...new Set(pool)];
  const [printOf, soundsOfText, namesOfText] = [
    readOnce(fingerprint),
    readOnce(soundsIn),
    readOnce(namesIn),
  ];
  for (const text of unique)
    for (const concept of printOf(text).concepts)
      counts.set(concept, (counts.get(concept) ?? 0) + 1);
  const rareLimit = Math.max(4, Math.round(unique.length * 0.03));
  const isRare = (/** @type {string} */ concept) =>
    !concept.startsWith('cause:') &&
    concept !== 'kill' &&
    concept !== 'injure' &&
    (counts.get(concept) ?? 1) <= rareLimit;
  const weight = (/** @type {string} */ concept) =>
    Math.log(1 + (unique.length + 1) / (counts.get(concept) ?? 1));
  const sum = (/** @type {Iterable<string>} */ concepts) =>
    [...concepts].reduce((total, concept) => total + weight(concept), 0);

  /**
   * How sure it is that two titles report the same event: 0 means no or not sure.
   * @param {string} left @param {string} right
   */
  const titles = (left, right) => {
    const [a, b] = [printOf(left), printOf(right)];
    if (
      a.isUrdu !== b.isUrdu ||
      isDisjoint(a.numbers, b.numbers) ||
      isDisjoint(a.directions, b.directions)
    )
      return 0;
    const [causesA, causesB] = [causesOf(a.concepts), causesOf(b.concepts)];
    if (isDisjoint(causesA, causesB) || isDisjoint(subjectsOf(a.concepts), subjectsOf(b.concepts)))
      return 0;
    const words = shared(a.concepts, b.concepts);
    const rare = words.filter(isRare);
    const numbers = shared(a.numbers, b.numbers);
    const coverage = sum(words) / Math.max(1e-9, Math.min(sum(a.concepts), sum(b.concepts)));
    // A large exact number such as 75,000 is rare. A small one needs a rare name and the same
    // cause.
    if (numbers.some((number) => Number(number) >= 1000) && words.length >= 2)
      return 0.7 + coverage * 0.3;
    if (
      numbers.length > 0 &&
      words.length >= 2 &&
      rare.length >= 1 &&
      shared(causesA, causesB).length > 0
    )
      return 0.7 + coverage * 0.3;
    if (words.length >= 4 && rare.length >= 2 && coverage >= 0.6) return coverage;
    return 0;
  };

  /**
   * Compares a title with the text of a story. At least one rare word must also be in the story's
   * own headlines.
   * @param {string} title @param {string[]} headlines @param {string} body
   */
  const story = (title, headlines, body) => {
    const direct = Math.max(0, ...headlines.map((headline) => titles(title, headline)));
    const a = printOf(title);
    const own = headlines.filter((headline) => printOf(headline).isUrdu === a.isUrdu);
    if (direct > 0 || own.length === 0) return direct;
    const whole = printOf([...own, body].join(' '));
    if (
      [...a.numbers].some((number) => !whole.numbers.has(number)) ||
      own.some((headline) => isDisjoint(a.directions, printOf(headline).directions))
    )
      return 0;
    if (
      [...causesOf(a.concepts), ...subjectsOf(a.concepts)].some(
        (cause) => !whole.concepts.has(cause),
      )
    )
      return 0;
    const words = shared(a.concepts, whole.concepts);
    const inHeadline = shared(a.concepts, printOf(own.join(' ')).concepts);
    const coverage = sum(words) / Math.max(1e-9, sum(a.concepts));
    return words.length >= 4 &&
      words.filter(isRare).length >= 2 &&
      inHeadline.length >= 2 &&
      inHeadline.some(isRare) &&
      coverage >= 0.75
      ? coverage * 0.9
      : 0;
  };
  /**
   * Compares an English and an Urdu text, by words with a known meaning and by names.
   * @param {string} left @param {string} right
   */
  const across = (left, right) => {
    const { concepts: a, isUrdu } = printOf(left);
    const { concepts: b, isUrdu: isOtherUrdu } = printOf(right);
    if (isUrdu === isOtherUrdu) return false;
    if (isDisjoint(causesOf(a), causesOf(b)) || isDisjoint(subjectsOf(a), subjectsOf(b)))
      return false;
    const known = shared(a, b);
    const sounds = soundsOfText(isUrdu ? left : right);
    const names = namesOfText(isUrdu ? right : left)
      .filter(([, sound]) => sounds.has(sound))
      .map(([name]) => name);
    const words = [...known, ...names];
    return (
      words.length >= 4 &&
      words.filter(isRare).length >= 3 &&
      words.some((word) => names.includes(word) || word.startsWith('place:'))
    );
  };
  return { titles, story, across, isRare };
}

/** @param {any} content */
const bodyOf = (content) =>
  content
    ? [content.what_happened, content.background, ...(content.reading ?? [])]
        .filter(Boolean)
        .join(' ')
    : '';

/** @param {any} story */
function storyTexts(story) {
  const contents = [story.content_en, story.content_ur].filter(Boolean);
  const headlines = [
    story.headline,
    ...(story.source_titles ?? []),
    ...contents.map((content) => content.headline),
  ].filter(Boolean);
  return { headlines, english: bodyOf(story.content_en), urdu: bodyOf(story.content_ur) };
}

/**
 * Gives each headline to the one story about the same event. A headline that fits two stories
 * equally well is not given to any.
 * @template {{ id: number, title: string, published_ms: number }} H
 * @param {any[]} stories
 * @param {H[]} headlines
 * @returns {Map<any, H[]>} By story.
 */
export function matchHeadlines(stories, headlines) {
  const texts = stories.map((story) => ({ story, ...storyTexts(story) }));
  const { story: compare } = createMatcher([
    ...headlines.map(({ title }) => title),
    ...texts.flatMap((text) => text.headlines.slice(0, 2)),
  ]);
  /** @type {Map<any, H[]>} */
  const matches = new Map();
  for (const headline of headlines) {
    const isUrdu = /\p{Script=Arabic}/u.test(headline.title);
    const ranked = texts
      .map((text) => ({
        text,
        score: compare(headline.title, text.headlines, isUrdu ? text.urdu : text.english),
      }))
      .filter(
        ({ text, score }) =>
          score > 0 &&
          !(
            Math.abs((text.story.published_ms ?? headline.published_ms) - headline.published_ms) >
            36 * 3600000
          ),
      )
      .sort((a, b) => b.score - a.score);
    const [best, second] = ranked;
    if (
      !best ||
      (second &&
        second.score > best.score * 0.85 &&
        !(best.text.story.event_id && best.text.story.event_id === second.text.story.event_id))
    )
      continue;
    matches.set(best.text.story, [...(matches.get(best.text.story) ?? []), headline]);
  }
  return matches;
}

// Snow, floods and earthquakes hit a whole region. Reports about one place and one of these causes
// belong to one event.
const WIDE_CAUSES = new Set(['cause:weather', 'cause:quake']);

/**
 * @param {Set<string>} concepts Of the headline.
 * @param {Set<string>} inHeadlines
 * @param {Set<string>} whole Of the story.
 */
function isSameDisaster(concepts, inHeadlines, whole) {
  return (
    [...concepts].some((concept) => WIDE_CAUSES.has(concept) && whole.has(concept)) &&
    [...concepts].some((concept) => concept.startsWith('place:') && inHeadlines.has(concept))
  );
}

// These words are in the news about many events, so they do not show that two texts have the same
// subject.
const GENERAL = new Set(
  'kill injure president minister court arrest soldier child police claim warn call urge return meet hold plan new'.split(
    ' ',
  ),
);

/**
 * A later report or a comment about the same subject: "UN to meet on Trump's Cuba attack" after "US
 * bombs Cuba".
 * @param {Set<string>} concepts Of the headline.
 * @param {Set<string>} inHeadlines
 * @param {Set<string>} short Of the story.
 * @param {(concept: string) => boolean} isRare
 */
function isSameSubject(concepts, inHeadlines, short, isRare) {
  const words = shared(concepts, short).filter((word) => !GENERAL.has(word));
  const known = words.filter((word) => inHeadlines.has(word));
  if (isDisjoint(causesOf(concepts), causesOf(short)) || known.length < 2) return false;
  if (known.length >= 4 && known.filter(isRare).length >= 2) return true;
  // The United States and Pakistan are in too many headlines to show anything.
  const isPlace = (/** @type {string} */ word) =>
    (COUNTRY_IDS.has(word) || word.startsWith('place:')) && word !== 'us' && word !== 'pakistan';
  // A country together with what happened there, or a country together with a rare name.
  return (
    known.some(isPlace) &&
    (known.length >= 3 ||
      known.some((word) => !COUNTRY_IDS.has(word) && !isPlace(word) && isRare(word)))
  );
}

/**
 * Headlines about a story of this email. This is less strict than matching for a link: a doubtful
 * headline is only not repeated.
 * @param {any[]} stories
 * @param {Array<{ id: number, title: string, snippet?: string | null, published_ms: number }>}
 *   headlines
 * @returns {Set<number>} Ids of the headlines.
 */
export function findCoveredHeadlines(stories, headlines) {
  const texts = stories.map((story) => ({ story, ...storyTexts(story) }));
  const {
    story: compare,
    across,
    isRare,
  } = createMatcher([
    ...headlines.map(({ title }) => title),
    ...texts.flatMap((text) => text.headlines.slice(0, 2)),
  ]);
  const read = readOnce(conceptsOf);
  return new Set(
    headlines
      .filter((headline) =>
        texts.some(({ story, headlines: own, english, urdu }) => {
          if (
            Math.abs((story.published_ms ?? headline.published_ms) - headline.published_ms) >
            36 * 3600000
          )
            return false;
          const isUrdu = /\p{Script=Arabic}/u.test(headline.title);
          const body = isUrdu ? urdu : english;
          const short = [story.content_en, story.content_ur]
            .filter(Boolean)
            .map((content) => `${content.headline} ${content.what_happened}`);
          return (
            compare(headline.title, own, body) > 0 ||
            isSameDisaster(
              read(headline.title),
              read(own.join(' ')),
              read([...own, body].join(' ')),
            ) ||
            isSameSubject(
              read(headline.title),
              read(own.join(' ')),
              read([...own, ...short].join(' ')),
              isRare,
            ) ||
            short.some((text) => across(`${headline.title} ${headline.snippet ?? ''}`, text))
          );
        }),
      )
      .map(({ id }) => id),
  );
}

/**
 * Removes headlines about an event that is already in the list or in the known titles. The first
 * one stays.
 * An English and an Urdu headline are compared together with their summaries, because the titles
 * alone say too little.
 * @template {{ title: string, snippet?: string | null }} H
 * @param {H[]} headlines Best first.
 * @param {string[]} [knownTitles] Titles the reader has already seen.
 * @returns {H[]}
 */
export function removeRepeatedEvents(headlines, knownTitles = []) {
  const { titles, across } = createMatcher([
    ...headlines.map(({ title }) => title),
    ...knownTitles,
  ]);
  /** @type {H[]} */
  const kept = [];
  for (const headline of headlines) {
    const text = (/** @type {H} */ item) => `${item.title} ${item.snippet ?? ''}`;
    const isKnown =
      [...kept.map(({ title }) => title), ...knownTitles].some(
        (title) => titles(headline.title, title) > 0,
      ) ||
      kept.some((other) => across(text(headline), text(other))) ||
      knownTitles.some((title) => across(text(headline), title));
    if (!isKnown) kept.push(headline);
  }
  return kept;
}
