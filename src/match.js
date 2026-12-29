// Finds texts about the same event in code only. Restricted headlines are compared here and never sent to AI.
// When the evidence is not strong, the answer is "not the same".
import { extractDirections, extractNumbers } from './dedupe.js';
import { normalizeTitle } from './normalize.js';

const COMMON_WORDS = new Set((
  'the a an in on of to for is are was were be been being it its this that these those by at as and or with from has have had will would could should can may might about into over after '
  + 'before amid during under between against than then says say said tells told new latest live update updates news report reports video watch why how what who when where his her their our your '
  + 'he she they we you i not no more most just still also out up down off all his man men people person country world day days year years week month today yesterday first last two one three '
  + 'کی کے کا کو میں نے سے پر ہے ہیں تھا تھی تھے اور یہ وہ اس ان کہ بھی ہو ہوا ہوئی ہوئے کر کیا گیا گئی گئے گا گی گے نہیں ایک دو تین تک جب تو ہی کوئی کچھ لیے ساتھ بعد پہلے خلاف دیا دی دے رہا رہی رہے والے والی والا جا نئی نیا نئے آج'
).split(' '));

/** Words with the same meaning get one name. Causes of deaths are kept apart, because they show different events. */
const CONCEPTS = /** @type {Record<string, string>} */ (Object.fromEntries(Object.entries({
  kill: 'kill kills killed killing dead die dies died death deaths toll fatalities fatality ہلاک جاں ہلاکتیں ہلاکتوں اموات شہید',
  injure: 'injure injured injures injuries injury wounded hurt زخمی',
  'cause:violence': 'shot shoot shooting gunfire gunmen gunman violence clash clashes militant militants ambush firing فائرنگ تشدد جھڑپ جھڑپیں مسلح',
  'cause:accident': 'accident crash crashes crashed collision collides overturns derail derails derailed حادثہ حادثے ٹکر',
  'cause:fire': 'fire blaze inferno آگ آتشزدگی',
  'cause:weather': 'flood floods flooding rain rains storm snow snowfall blizzard cyclone hurricane tornado avalanche landslide heatwave سیلاب بارش بارشوں طوفان برفباری',
  'cause:blast': 'blast blasts bomb bombing explosion explosions دھماکا دھماکہ دھماکے بم',
  'cause:quake': 'earthquake quake tremor tremors زلزلہ زلزلے',
  'cause:collapse': 'collapse collapses collapsed منہدم',
  // Two different goods can change by the same amount on one day.
  'subject:gold': 'gold سونا سونے', 'subject:silver': 'silver چاندی', 'subject:petrol': 'petrol gasoline پیٹرول پٹرول', 'subject:diesel': 'diesel ڈیزل', 'subject:currency': 'dollar rupee ڈالر روپیہ', 'subject:shares': 'stocks shares kse psx حصص اسٹاک',
  strike: 'strike strikes airstrike airstrikes attack attacks attacked raid raids حملہ حملے حملوں',
  president: 'president presidential صدر', minister: 'minister pm premier وزیراعظم وزیر', court: 'court courts judge supreme عدالت عدالتی ہائیکورٹ',
  us: 'us usa american america washington امریکا امریکہ امریکی', india: 'india indian indias بھارت بھارتی', israel: 'israel israeli israels اسرائیل اسرائیلی',
  gaza: 'gaza gazas palestinian palestinians palestine hamas غزہ فلسطینی فلسطین حماس', russia: 'russia russian russias moscow kremlin روس روسی', ukraine: 'ukraine ukrainian kyiv یوکرین یوکرینی',
  iran: 'iran iranian irans tehran ایران ایرانی', china: 'china chinese beijing چین چینی', cuba: 'cuba cuban cubas havana کیوبا', pakistan: 'pakistan pakistani pakistans islamabad پاکستان پاکستانی',
  afghanistan: 'afghanistan afghan kabul taliban افغانستان افغان', finland: 'finland finnish', nigeria: 'nigeria nigerian', germany: 'germany german berlin جرمنی',
}).flatMap(([concept, words]) => words.split(' ').map((word) => [word, concept]))));

const YEAR = /^(?:19|20)\d\d$/;

/** @param {string} text @returns {Set<string>} */
function conceptsOf(text) {
  const words = normalizeTitle(text).split(' ').filter((word) => word && !COMMON_WORDS.has(word) && !/^\d+$/.test(word));
  return new Set(words.map((word) => CONCEPTS[word] ?? (/^[a-z]+$/.test(word) ? word.replace(/(?:ies)$/, 'y').replace(/(?<=[a-z]{3})(?:ing|ed|es|s)$/, '') : word)));
}

/** @typedef {{ concepts: Set<string>, numbers: Set<string>, directions: Set<string>, isUrdu: boolean }} Fingerprint */

/** @param {string} text @returns {Fingerprint} */
function fingerprint(text) {
  return {
    concepts: conceptsOf(text),
    numbers: new Set(extractNumbers(text).filter((number) => !YEAR.test(number))),
    directions: new Set(extractDirections(text).filter((tag) => tag === 'up' || tag === 'down')),
    isUrdu: /\p{Script=Arabic}/u.test(text),
  };
}

const shared = (/** @type {Set<string>} */ a, /** @type {Set<string>} */ b) => [...a].filter((item) => b.has(item));
const isDisjoint = (/** @type {Set<string>} */ a, /** @type {Set<string>} */ b) => a.size > 0 && b.size > 0 && shared(a, b).length === 0;
const causesOf = (/** @type {Set<string>} */ concepts) => new Set([...concepts].filter((concept) => concept.startsWith('cause:')));
const subjectsOf = (/** @type {Set<string>} */ concepts) => new Set([...concepts].filter((concept) => concept.startsWith('subject:')));

/**
 * Makes a comparison that knows which words are rare today. "Cuba" proves little on a day with twenty stories about Cuba.
 * @param {string[]} pool All titles of today.
 */
export function createMatcher(pool) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  const unique = [...new Set(pool)];
  for (const text of unique) for (const concept of conceptsOf(text)) counts.set(concept, (counts.get(concept) ?? 0) + 1);
  const rareLimit = Math.max(4, Math.round(unique.length * 0.03));
  const isRare = (/** @type {string} */ concept) => !concept.startsWith('cause:') && concept !== 'kill' && concept !== 'injure' && (counts.get(concept) ?? 1) <= rareLimit;
  const weight = (/** @type {string} */ concept) => Math.log(1 + (unique.length + 1) / (counts.get(concept) ?? 1));
  const sum = (/** @type {Iterable<string>} */ concepts) => [...concepts].reduce((total, concept) => total + weight(concept), 0);

  /**
   * How sure it is that two titles report the same event: 0 means no or not sure.
   * @param {string} left @param {string} right
   */
  const titles = (left, right) => {
    const [a, b] = [fingerprint(left), fingerprint(right)];
    if (a.isUrdu !== b.isUrdu || isDisjoint(a.numbers, b.numbers) || isDisjoint(a.directions, b.directions)) return 0;
    const [causesA, causesB] = [causesOf(a.concepts), causesOf(b.concepts)];
    if (isDisjoint(causesA, causesB) || isDisjoint(subjectsOf(a.concepts), subjectsOf(b.concepts))) return 0;
    const words = shared(a.concepts, b.concepts);
    const rare = words.filter(isRare);
    const numbers = shared(a.numbers, b.numbers);
    const coverage = sum(words) / Math.max(1e-9, Math.min(sum(a.concepts), sum(b.concepts)));
    // A large exact number such as 75,000 is rare. A small one needs a rare name and the same cause.
    if (numbers.some((number) => Number(number) >= 1000) && words.length >= 2) return 0.7 + coverage * 0.3;
    if (numbers.length > 0 && words.length >= 2 && rare.length >= 1 && shared(causesA, causesB).length > 0) return 0.7 + coverage * 0.3;
    if (words.length >= 4 && rare.length >= 2 && coverage >= 0.6) return coverage;
    return 0;
  };

  /**
   * Compares a title with the text of a story. At least one rare word must also be in the story's own headlines.
   * @param {string} title @param {string[]} headlines @param {string} body
   */
  const story = (title, headlines, body) => {
    const direct = Math.max(0, ...headlines.map((headline) => titles(title, headline)));
    const a = fingerprint(title);
    const own = headlines.filter((headline) => fingerprint(headline).isUrdu === a.isUrdu);
    if (direct > 0 || own.length === 0) return direct;
    const whole = fingerprint([...own, body].join(' '));
    if ([...a.numbers].some((number) => !whole.numbers.has(number)) || own.some((headline) => isDisjoint(a.directions, fingerprint(headline).directions))) return 0;
    if ([...causesOf(a.concepts), ...subjectsOf(a.concepts)].some((cause) => !whole.concepts.has(cause))) return 0;
    const words = shared(a.concepts, whole.concepts);
    const inHeadline = shared(a.concepts, conceptsOf(own.join(' ')));
    const coverage = sum(words) / Math.max(1e-9, sum(a.concepts));
    return words.length >= 4 && words.filter(isRare).length >= 2 && inHeadline.length >= 2 && inHeadline.some(isRare) && coverage >= 0.75 ? coverage * 0.9 : 0;
  };
  return { titles, story };
}

/** @param {any} content */
const bodyOf = (content) => (content ? [content.what_happened, content.background, ...(content.reading ?? [])].filter(Boolean).join(' ') : '');

/** @param {any} story */
function storyTexts(story) {
  const contents = [story.content_en, story.content_ur].filter(Boolean);
  const headlines = [story.headline, ...(story.source_titles ?? []), ...contents.map((content) => content.headline)].filter(Boolean);
  return { headlines, english: bodyOf(story.content_en), urdu: bodyOf(story.content_ur) };
}

/**
 * Gives each headline to the one story about the same event. A headline that fits two stories equally well is not given to any.
 * @template {{ id: number, title: string, published_ms: number }} H
 * @param {any[]} stories
 * @param {H[]} headlines
 * @returns {Map<any, H[]>} By story.
 */
export function matchHeadlines(stories, headlines) {
  const texts = stories.map((story) => ({ story, ...storyTexts(story) }));
  const { story: compare } = createMatcher([...headlines.map(({ title }) => title), ...texts.flatMap((text) => text.headlines.slice(0, 2))]);
  /** @type {Map<any, H[]>} */
  const matches = new Map();
  for (const headline of headlines) {
    const isUrdu = /\p{Script=Arabic}/u.test(headline.title);
    const ranked = texts.map((text) => ({ text, score: compare(headline.title, text.headlines, isUrdu ? text.urdu : text.english) }))
      .filter(({ text, score }) => score > 0 && !(Math.abs((text.story.published_ms ?? headline.published_ms) - headline.published_ms) > 36 * 3600000))
      .sort((a, b) => b.score - a.score);
    const [best, second] = ranked;
    if (!best || (second && second.score > best.score * 0.85 && !(best.text.story.event_id && best.text.story.event_id === second.text.story.event_id))) continue;
    matches.set(best.text.story, [...(matches.get(best.text.story) ?? []), headline]);
  }
  return matches;
}

/**
 * Removes headlines about an event that is already in the list or in the known titles. The first one stays.
 * @template {{ title: string }} H
 * @param {H[]} headlines Best first.
 * @param {string[]} [knownTitles] Titles the reader has already seen.
 * @returns {H[]}
 */
export function removeRepeatedEvents(headlines, knownTitles = []) {
  const { titles } = createMatcher([...headlines.map(({ title }) => title), ...knownTitles]);
  /** @type {H[]} */
  const kept = [];
  for (const headline of headlines) {
    if ([...kept.map(({ title }) => title), ...knownTitles].every((title) => titles(headline.title, title) === 0)) kept.push(headline);
  }
  return kept;
}
