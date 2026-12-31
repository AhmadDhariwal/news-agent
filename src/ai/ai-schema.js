// What may be sent to Gemini, and what may be accepted from it.
import {
  cleanScript,
  countLongQuotes,
  fitBoth,
  inventedNumbers,
  longestCopiedRun,
  MIXED_EVENTS,
  numbersIn,
  sentencesOf,
  unequalNumbers,
} from '../text/check-text.js';
import { allCountries, countriesIn, readCountries } from '../places/countries.js';
import { areOtherNames, conceptsOf, placesOf } from '../matching/match.js';
import { normalizeTitle } from '../text/normalize.js';
import { isPakistan, TOPICS, WORLD_REGIONS } from '../places/regions.js';
import { isVaguePlace } from '../places/story-place.js';

/**
 * The last gate before every AI request. Only sources marked "full" pass.
 * @template {{ ai_mode: string }} T
 * @param {T[]} articles
 * @returns {T[]}
 */
export function onlyAiAllowed(articles) {
  return articles.filter((article) => article.ai_mode === 'full');
}

/** @param {string[]} categories */
export function triageSchema(categories) {
  return {
    type: 'object',
    properties: {
      stories: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            article_ids: { type: 'array', items: { type: 'integer' } },
            existing_story_id: { type: ['integer', 'null'] },
            category: { type: 'string', enum: categories },
            importance: { type: 'integer', minimum: 1, maximum: 10 },
            status: { type: 'string', enum: ['new', 'development', 'repeat'] },
            country: { type: 'string' },
            world_region: { type: 'string', enum: WORLD_REGIONS.map(({ id }) => id) },
            topic: { type: 'string', enum: TOPICS },
          },
          required: [
            'article_ids',
            'existing_story_id',
            'category',
            'importance',
            'status',
            'country',
            'world_region',
            'topic',
          ],
        },
      },
    },
    required: ['stories'],
  };
}

export const JOINING_SCHEMA = {
  type: 'object',
  properties: {
    groups: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          relation: { type: 'string', enum: ['same', 'related'] },
          story_ids: { type: 'array', items: { type: 'integer' } },
        },
        required: ['relation', 'story_ids'],
      },
    },
  },
  required: ['groups'],
};

const TEXT_FIELDS = [
  'headline',
  'what_happened',
  'why_it_matters',
  'background',
  'conflicting_reports',
];
const REQUIRED_TEXT = ['headline', 'what_happened'];
const MAX_LENGTH = {
  headline: 160,
  what_happened: 1200,
  why_it_matters: 300,
  background: 400,
  conflicting_reports: 400,
};
const NOTHING =
  /^(?:null|none|nil|n\/a|no (?:new |major |significant )?(?:change|changes|update|updates)\b.*|کوئی نہیں|نہیں)\.?$/i;
const ATTRIBUTION =
  /\b(?:sa(?:id|ys?|ying)|according to|claim(?:s|ed)?|announce[sd]?|state[sd]|statement|report(?:s|ed)|accuse[sd]?|call(?:s|ed)|describe[sd]?|argue[sd]?|den(?:y|ies|ied)|blame[sd]?|told|warn(?:s|ed)|insist(?:s|ed)?)\b/i;

const URDU_ATTRIBUTION = /کے مطابق|کہنا|کہا|کہتے|دعو|الزام|بتایا|بیان|ٹھہرا/;

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'in',
  'on',
  'of',
  'to',
  'for',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'it',
  'its',
  'this',
  'that',
  'these',
  'those',
  'by',
  'at',
  'as',
  'and',
  'or',
  'with',
  'from',
  'has',
  'have',
  'had',
  'will',
  'would',
  'could',
  'should',
  'can',
  'may',
  'about',
  'into',
  'over',
  'after',
  'کی',
  'کے',
  'کا',
  'کو',
  'میں',
  'نے',
  'سے',
  'پر',
  'ہے',
  'ہیں',
  'تھا',
  'تھی',
  'تھے',
  'اور',
  'یہ',
  'وہ',
  'اس',
  'ان',
  'کہ',
  'بھی',
  'ہو',
  'ہوا',
  'ہوئی',
  'ہوئے',
  'کر',
  'کیا',
  'گیا',
  'گئی',
  'گئے',
  'گا',
  'گی',
  'گے',
]);

const languageSchema = {
  type: 'object',
  properties: Object.fromEntries(
    TEXT_FIELDS.map((field) => [
      field,
      { type: REQUIRED_TEXT.includes(field) ? 'string' : ['string', 'null'] },
    ]),
  ),
  required: [...REQUIRED_TEXT, 'reading'],
};
/** @type {any} */ (languageSchema.properties).reading = {
  type: 'array',
  items: { type: 'string' },
};

const SECTIONS = ['pakistan', 'world', 'business', 'technology', 'sport', 'entertainment'];

/** One name in both languages. */
const pairSchema = {
  type: 'object',
  properties: { english: { type: 'string' }, urdu: { type: 'string' } },
  required: ['english', 'urdu'],
};

export const WRITING_SCHEMA = {
  type: 'object',
  properties: {
    stories: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          story_ref: { type: 'integer' },
          what_changed: { type: ['string', 'null'] },
          section: { type: 'string', enum: SECTIONS },
          main_event: { type: 'string' },
          second_event: {
            type: ['object', 'null'],
            properties: { event: { type: 'string' }, connected_by: { type: ['integer', 'null'] } },
            required: ['event', 'connected_by'],
          },
          kind: { type: 'string', enum: ['event', 'reaction', 'picture'] },
          reaction_to: { type: ['string', 'null'] },
          deaths: { type: ['integer', 'null'] },
          higher_deaths: {
            type: ['object', 'null'],
            properties: { number: { type: 'integer' }, source: pairSchema },
            required: ['number', 'source'],
          },
          claim_by: { ...pairSchema, type: ['object', 'null'] },
          claim_about: { type: ['string', 'null'], enum: ['number', 'blame', 'own_reason', null] },
          place: { ...pairSchema, type: ['object', 'null'] },
          names: { type: 'array', items: pairSchema },
          event_date: { type: ['string', 'null'] },
          old_event: { type: ['string', 'null'] },
          new_fact: { type: ['string', 'null'] },
          english: languageSchema,
          urdu: languageSchema,
        },
        required: [
          'story_ref',
          'what_changed',
          'section',
          'main_event',
          'second_event',
          'kind',
          'reaction_to',
          'deaths',
          'higher_deaths',
          'claim_by',
          'claim_about',
          'place',
          'names',
          'event_date',
          'old_event',
          'new_fact',
          'english',
          'urdu',
        ],
      },
    },
  },
  required: ['stories'],
};

/** @param {string} text @param {string} list @returns {any[]} */
function parseList(text, list) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The answer is not valid JSON');
  }
  if (!Array.isArray(data?.[list])) throw new Error(`The answer has no ${list} list`);
  return data[list];
}

/**
 * Checks the sorting answer. Only known IDs pass, and each article is used once. One wrong entry
 * does not spoil the
 * others: its articles are returned as missing, so they can be asked again.
 * @param {string} text
 * @param {{ articleIds: number[], storyIds: number[], categories: string[] }} known
 * @returns {{ stories: any[], missing: number[] }}
 */
export function validateTriage(text, { articleIds, storyIds, categories }) {
  const open = new Set(articleIds);
  const stories = parseList(text, 'stories').flatMap((story) => {
    if (!Array.isArray(story?.article_ids) || !categories.includes(story.category)) return [];
    if (!Number.isInteger(story.importance) || story.importance < 1 || story.importance > 10)
      return [];
    if (!['new', 'development', 'repeat'].includes(story.status)) return [];
    const isKnownStory = storyIds.includes(story.existing_story_id);
    // A repeat of an unknown story cannot be saved. The articles are asked again.
    if (story.status !== 'new' && !isKnownStory) return [];
    const ids = story.article_ids.filter((/** @type {number} */ id) => open.delete(id));
    if (ids.length === 0) return [];
    const named =
      typeof story.country === 'string'
        ? story.country
            .replace(/[^\p{L}\p{M} .'’()-]/gu, '')
            .trim()
            .slice(0, 40)
        : '';
    // News about Pakistan and another country is Pakistan news.
    let country = named;
    if (isPakistan(named)) country = 'Pakistan';
    else if (named && isVaguePlace(named)) country = 'International';
    const region = WORLD_REGIONS.some(({ id }) => id === story.world_region)
      ? story.world_region
      : 'other';
    // News that Pakistani media report from abroad is World news, even when the model says
    // "pakistan".
    const isAbroad =
      Boolean(country) &&
      country !== 'Pakistan' &&
      (country !== 'International' || region !== 'south-asia');
    let category = story.category;
    if (story.category === 'pakistan' && isAbroad && categories.includes('world')) {
      category = 'world';
    } else if (
      story.category === 'world' &&
      country === 'Pakistan' &&
      categories.includes('pakistan')
    ) {
      category = 'pakistan';
    }
    return [
      {
        article_ids: ids,
        existing_story_id: story.status === 'new' ? null : story.existing_story_id,
        category,
        importance: story.importance,
        status: story.status,
        country: country || null,
        world_region: region,
        topic: TOPICS.includes(story.topic) ? story.topic : 'other',
      },
    ];
  });
  if (stories.length === 0) throw new Error('The answer has no usable story');
  return { stories, missing: [...open] };
}

/**
 * Checks which stories belong together. Unknown and repeated IDs are left out.
 * @param {string} text
 * @param {number[]} storyIds
 * @returns {Array<{ relation: 'same' | 'related', story_ids: number[] }>}
 */
export function validateJoining(text, storyIds) {
  /** @type {Record<string, Set<number>>} */
  const open = { same: new Set(storyIds), related: new Set(storyIds) };
  return parseList(text, 'groups').flatMap((group) => {
    if (!open[group?.relation] || !Array.isArray(group.story_ids)) return [];
    const ids = group.story_ids.filter((/** @type {number} */ id) =>
      open[group.relation].delete(id),
    );
    return ids.length > 1 ? [{ relation: group.relation, story_ids: ids }] : [];
  });
}

/**
 * True when why_it_matters only repeats words already stated in the headline or what_happened.
 * @param {string | null | undefined} why
 * @param {string | null | undefined} headline
 * @param {string | null | undefined} whatHappened
 */
export function isRedundantWhyItMatters(why, headline, whatHappened) {
  const whyNorm = normalizeTitle(String(why ?? ''));
  if (!whyNorm) return true;
  const storyNorm = normalizeTitle(`${headline ?? ''} ${whatHappened ?? ''}`);
  if (!storyNorm) return false;
  if (storyNorm.includes(whyNorm)) return true;
  const storyWords = new Set(storyNorm.split(' ').filter((word) => word && !STOP_WORDS.has(word)));
  const whyWords = whyNorm.split(' ').filter((word) => word && !STOP_WORDS.has(word));
  if (whyWords.length === 0) return true;
  const repeated = whyWords.filter((word) => storyWords.has(word)).length;
  return repeated / whyWords.length >= 0.75;
}

/**
 * @typedef {object} StoryRequest What is known about a story that Gemini writes.
 * @property {number} story_ref
 * @property {number} short_max Characters of the short version.
 * @property {number} reading_max_words
 * @property {string} source_text Titles and texts that were sent. It is only compared, never saved.
 * @property {Array<{ id: number, source: string, language: string, title: string, text: string,
 *   published_ms: number }>} [articles] The texts that were sent, one by one. Only compared, never
 *   saved.
 * @property {boolean} has_previous An earlier version was already sent to the reader.
 * @property {number} [published_ms] The newest article of the story.
 * @property {boolean} needs_attribution Only government or state-controlled sources report it.
 */

const isUrduText = (/** @type {string} */ text) =>
  (text.match(/\p{Script=Arabic}/gu) ?? []).length >
  (text.match(/\p{Script=Latin}/gu) ?? []).length;

/**
 * @param {any} content
 * @param {'english' | 'urdu'} language
 * @param {number[]} knownNumbers
 * @param {boolean} isLastTry
 */
function checkContent(content, language, knownNumbers, isLastTry) {
  /** @type {Record<string, string | null>} */
  const clean = {};
  for (const field of TEXT_FIELDS) {
    const isRequired = REQUIRED_TEXT.includes(field);
    try {
      const raw = typeof content?.[field] === 'string' ? content[field].trim() : '';
      const text = NOTHING.test(raw) ? '' : cleanScript(raw, language, isLastTry);
      if (!text && isRequired) throw new Error('is missing');
      if (text.length > MAX_LENGTH[/** @type {keyof typeof MAX_LENGTH} */ (field)])
        throw new Error('is too long');
      if (text && isUrduText(text) !== (language === 'urdu'))
        throw new Error('is in the wrong language');
      if (inventedNumbers(text, knownNumbers).length > 0)
        throw new Error('has a number that is not in the source');
      clean[field] = text || null;
    } catch (error) {
      // The story is complete without the optional parts, so a faulty one is only left out.
      if (isRequired)
        throw new Error(`${language} ${field} ${/** @type {Error} */ (error).message}`);
      clean[field] = null;
    }
  }
  if (
    clean.why_it_matters &&
    isRedundantWhyItMatters(clean.why_it_matters, clean.headline, clean.what_happened)
  )
    clean.why_it_matters = null;
  return clean;
}

const wordCount = (/** @type {string[]} */ paragraphs) => {
  const words = paragraphs.join(' ').split(/\s+/);
  return words.filter(Boolean).length;
};

/**
 * @param {any} story
 * @param {StoryRequest} request
 * @param {number[]} knownNumbers
 * @param {boolean} isLastTry
 */
function checkReading(story, request, knownNumbers, isLastTry) {
  const [english, urdu] = /** @type {Array<'english' | 'urdu'>} */ (['english', 'urdu']).map(
    (language) => {
      const paragraphs = Array.isArray(story[language]?.reading) ? story[language].reading : [];
      const clean = paragraphs
        .filter((/** @type {any} */ part) => typeof part === 'string')
        .map((/** @type {string} */ part) => cleanScript(part.trim(), language, isLastTry))
        .filter(Boolean);
      const text = clean.join('\n');
      if (!text) throw new Error(`${language} reading version is missing`);
      if (isUrduText(text) !== (language === 'urdu'))
        throw new Error(`${language} reading version is in the wrong language`);
      if (inventedNumbers(text, knownNumbers).length > 0)
        throw new Error(`${language} reading version has a number that is not in the source`);
      if (countLongQuotes(text) > 1)
        throw new Error(`${language} reading version has more than one quotation`);
      return clean;
    },
  );
  // Both languages lose their last paragraphs together, so they keep the same meaning.
  while (
    (wordCount(english) > request.reading_max_words * 1.15 ||
      wordCount(urdu) > request.reading_max_words * 1.4) &&
    english.length > 1 &&
    english.length === urdu.length
  ) {
    english.pop();
    urdu.pop();
  }
  if (wordCount(english) > request.reading_max_words * 1.3)
    throw new Error('reading version is longer than the source allows');
  if (longestCopiedRun(english.join(' '), request.source_text) >= 20)
    throw new Error('reading version copies the source');
  if (!isLastTry) {
    const wrongSpace = spaceInCountry(
      { headline: '', what_happened: english.join('\n') },
      { headline: '', what_happened: urdu.join('\n') },
    );
    if (wrongSpace) throw new Error(`reading version: ${wrongSpace}`);
  }
  return { english, urdu };
}

const DEATHS = /\b(?:kill(?:s|ed|ing)?|dead|die[sd]?|deaths?|casualties|fatalities)\b/i;
const COUNTED_DEATHS =
  /\b(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?)\b(?:\W+\w+){0,4}\W+(?:killed|dead|died|deaths?|fatalities)\b|\b(?:killed|killing|death toll|deaths?)\b(?:\W+\w+){0,4}\W+(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten)\b|(?:\d+|دو|تین|چار|پانچ|چھ|سات|آٹھ|نو|دس)\s+(?:\S+\s+){0,3}(?:ہلاک|جاں بحق|جان کی بازی|موت|اموات|کی جان)/i;

/**
 * What the reader must find in the short version: the subject of a reaction, and the number of
 * deaths.
 * @param {any} story @param {any} english @param {any} urdu Checked texts. @param {string} source
 * @returns {string | null} What is missing.
 */
function missingFact(story, english, urdu, source) {
  const short = `${english.headline} ${english.what_happened}`;
  if (story.kind === 'reaction') {
    const subject = [...conceptsOf(typeof story.reaction_to === 'string' ? story.reaction_to : '')];
    const inText = conceptsOf(short);
    if (
      subject.length === 0 ||
      subject.filter((word) => inText.has(word)).length < subject.length / 3
    )
      return 'the short version does not say which event the reaction is about';
    // "Recent military actions" is not enough when the source says where they were.
    const places = placesOf(short);
    const named = placesOf(source).filter((place) => !places.includes(place));
    if (places.length < 2 && named.length > 0)
      return (
        'the short version does not say which event the reaction is about: ' +
        `the source names ${named.slice(0, 4).join(', ')}`
      );
  }
  if (
    Number.isInteger(story.deaths) &&
    story.deaths > 1 &&
    numbersIn(source).includes(story.deaths)
  ) {
    for (const text of [short, `${urdu.headline} ${urdu.what_happened}`])
      if (!numbersIn(text).includes(story.deaths))
        return 'the short version does not give the number of deaths in both languages';
  } else if (DEATHS.test(short) && numbersIn(short).length === 0 && COUNTED_DEATHS.test(source))
    return 'the short version says that people died, but not how many';
  return null;
}

/**
 * True when a text has the name, also with another ending: "Houthi" and "Houthis". "Havana, Cuba"
 * needs both parts.
 * @param {string} text
 * @param {unknown} name
 */
function hasName(text, name) {
  const wordsOf = (/** @type {string} */ value) =>
    normalizeTitle(value.replace(/\b([A-Z])\.([A-Z])\b\.?/g, '$1$2'))
      .split(' ')
      .filter(Boolean);
  const words = wordsOf(text);
  return String(name)
    .split(/[,،]/)
    .map(wordsOf)
    .filter((part) => part.length > 0)
    .every((part) => {
      const long = part.filter((word) => word.length > 2);
      return (long.length > 0 ? long : part).some((word) =>
        words.some((other) => other.startsWith(word.length > 3 ? word.slice(0, -1) : word)),
      );
    });
}

/** @param {any} pair @returns {boolean} */
const isPair = (pair) =>
  [pair?.english, pair?.urdu].every(
    (name) => typeof name === 'string' && name.trim() !== '' && !NOTHING.test(name.trim()),
  );

/** "Worldwide" is not a place. @param {any} story */
const hasPlace = (story) =>
  isPair(story.place) && !isVaguePlace(story.place.english) && !isVaguePlace(story.place.urdu);

/**
 * A claim of one side needs its name and a word such as "say" in the headline and in the first
 * sentence.
 * @param {any} story
 * @param {any} english
 * @param {any} urdu Checked texts.
 */
function hidesClaim(story, english, urdu) {
  // What a side says about its own action, such as "we bombed Havana", is not disputed.
  if (!isPair(story.claim_by) || story.claim_about === 'own_reason') return false;
  return (
    [english.headline, sentencesOf(english.what_happened)[0] ?? ''].some(
      (text) => !hasName(text, story.claim_by.english) || !ATTRIBUTION.test(text),
    ) ||
    [urdu.headline, sentencesOf(urdu.what_happened)[0] ?? ''].some(
      (text) => !hasName(text, story.claim_by.urdu) || !URDU_ATTRIBUTION.test(text),
    )
  );
}

/**
 * Gemini knows who had an office before, and can write that name instead of the one in the source.
 * Refused in the last try too, so the story keeps the original text of one report.
 * @param {any} story @param {any} english @param {any} urdu Checked texts. @param {string} source
 * @returns {string | null}
 */
function differentPeople(story, english, urdu, source) {
  const en = `${english.headline} ${english.what_happened}`;
  const other = (Array.isArray(story.names) ? story.names : [])
    .filter(isPair)
    .find(
      (/** @type {any} */ pair) =>
        hasName(en, pair.english) &&
        !hasName(source, pair.english) &&
        areOtherNames(pair.english, pair.urdu),
    );
  return other
    ? `the two languages name different people: ${other.english} and ${other.urdu}. Use the name in the source`
    : null;
}

const MOON_SIGHTING_EN =
  /\b(?:sight(?:ed|ing)?|seen|visible|eclipse|crescent|eid|ramazan|ramadan|shawwal|ruet|hilal)\b/i;
const MOON_SIGHTING_UR = /نظر|گرہن|رویت|ہلال|عید|رمضان|شوال/;
const SPACE_NOUN_EN =
  '(?:missions?|bases?|landings?|orbit|surface|networks?|communications?|services?|flights?|exploration|stations?|travel|debris|walks?|operations?|satellites?)';
const SPACE_BEFORE_IN_EN = new RegExp(
  `(?:^|\\s)(?:(?:moon|lunar|mars|martian)(?: ${SPACE_NOUN_EN}){0,2}|(?:outer|deep|in|into|to|from|of|exploring|reaching|entering) space|spaceflight|space ${SPACE_NOUN_EN}(?: ${SPACE_NOUN_EN})?)$`,
  'i',
);
const SPACE_AFTER_IN_UR =
  /^(?:(?:چاند|قمری|مریخ)(?:\s|$)|(?:بیرونی|گہری)\s+خلا(?:\s|$)|خلا\s+(?:میں|کے\s+(?:مشن|مشنز|سفر|نیٹ|مہم|مہمات|گرد)|کا\s+سفر|کی\s+تسخیر)(?:\s|$)|خلائی\s+(?:مشن|مشنز|سفر|پرواز|پروازیں|اسٹیشن|نیٹ|مواصلات|مہم|مہمات|سیٹلائٹ|سیٹلائٹس|مدار|خدمات)(?:\s|$))/;
const SPACE_BEFORE_IN_UR =
  /(?:^|\s)(?:(?:چاند|قمری|مریخ)(?:\s+(?:کے|کی|کا|پر|گرد|مشن|مشنز|مدار|سطح|لینڈنگ|بیس|اڈا|اڈے|نیٹ|ورک|مہم|مہمات|سیٹلائٹ|سیٹلائٹس|خدمات|مواصلات)){0,3}|(?:بیرونی|گہری)\s+خلا|خلا\s+میں|خلائی\s+(?:مشن|مشنز|سفر|پرواز|پروازیں|اسٹیشن|نیٹ|ورک|مواصلات|مہم|مہمات|سیٹلائٹ|سیٹلائٹس|مدار|خدمات))$/;

/**
 * Finds a text that puts the Moon, Mars or space "in" a country, such as
 * "moon missions in the United States" or "امریکا میں چاند کے مشنز".
 * Phrases such as "the US space agency" or "launched from Florida" stay allowed.
 * @param {any} english @param {any} urdu Checked texts.
 * @returns {string | null}
 */
function spaceInCountry(english, urdu) {
  const spaceError =
    'do not put the Moon, Mars or space "in" a country: name the country with the agency, ' +
    'company or launch site (such as "US regulators" or "from Florida") instead';
  for (const clause of `${english.headline ?? ''}\n${english.what_happened ?? ''}`.split(
    /[.!?;:\n]+/,
  )) {
    if (!clause.trim() || MOON_SIGHTING_EN.test(clause)) continue;
    const { words, mentions } = readCountries(clause);
    for (const { start } of mentions) {
      let inPos = -1;
      if (words[start - 1]?.toLowerCase() === 'in') {
        inPos = start - 1;
      } else if (
        words[start - 2]?.toLowerCase() === 'in' &&
        words[start - 1]?.toLowerCase() === 'the'
      ) {
        inPos = start - 2;
      }
      if (
        inPos > 0 &&
        SPACE_BEFORE_IN_EN.test(words.slice(Math.max(0, inPos - 4), inPos).join(' '))
      ) {
        return spaceError;
      }
    }
  }
  for (const clause of `${urdu.headline ?? ''}\n${urdu.what_happened ?? ''}`.split(/[۔!؟؛:\n]+/)) {
    if (!clause.trim() || MOON_SIGHTING_UR.test(clause)) continue;
    const { words, mentions } = readCountries(clause);
    for (const { start, end } of mentions) {
      if (words[end] !== 'میں') continue;
      const after = words.slice(end + 1, end + 5).join(' ');
      const before = words.slice(Math.max(0, start - 4), start).join(' ');
      if (SPACE_AFTER_IN_UR.test(after) || SPACE_BEFORE_IN_UR.test(before)) {
        return spaceError;
      }
    }
  }
  return null;
}

/**
 * The place, and names and numbers that only one language has.
 * @param {any} story
 * @param {any} english
 * @param {any} urdu Checked texts.
 * @returns {string | null}
 */
function unequalFact(story, english, urdu) {
  const [en, ur] = [english, urdu].map((content) => `${content.headline} ${content.what_happened}`);
  // A reader in Pakistan knows where Rawalpindi is, and that a petrol price is for Pakistan.
  // "The American government" also says where: a country counts in every form.
  const isPlaceIn = (/** @type {string} */ text, /** @type {string} */ place) =>
    place
      .replace(/[,،]\s*(?:Pakistan|پاکستان)\s*$/i, '')
      .split(/[,،]/)
      .every(
        (part) =>
          hasName(text, part) ||
          countriesIn(part).some((country) => countriesIn(text).includes(country)),
      );
  if (
    hasPlace(story) &&
    !/^\s*Pakistan\s*$/i.test(story.place.english) &&
    !(isPlaceIn(en, story.place.english) && isPlaceIn(ur, story.place.urdu))
  )
    return `the short version does not say in both languages where it happened: ${story.place.english}`;
  const name = (Array.isArray(story.names) ? story.names : [])
    .filter(isPair)
    .find((/** @type {any} */ pair) => hasName(en, pair.english) !== hasName(ur, pair.urdu));
  if (name) return `only one language of the short version names ${name.english}`;
  const numbers = unequalNumbers(en, ur);
  return numbers.length > 0
    ? `only one language of the short version has the number ${numbers[0]}`
    : null;
}

const IN_THE_WORLD =
  /\b(?:in|at|across) (?:Worldwide|Global(?:ly)?|International|Various (?:countries|places|locations))\b|(?:عالمی سطح|دنیا بھر|بین الاقوامی) میں میں/i;
const COUNTRY_CONCEPTS = new Set(allCountries().map(({ id }) => id));
/**
 * The words that tell one event from another. A country alone does not: two events can both be in
 * Cuba.
 * @param {string} text
 */
const eventWords = (text) => [...conceptsOf(text)].filter((word) => !COUNTRY_CONCEPTS.has(word));
/** @param {string[]} words @param {Set<string>} text */
const partIn = (words, text) =>
  words.filter((word) => text.has(word)).length / Math.max(1, words.length);

/**
 * One story is about one main event. A sentence that only another report supports, a report that
 * says nothing about the headline, is a second
 * event. It may stay when a report about the headline also tells it.
 * @param {any} story
 * @param {any} english
 * @param {any} urdu Checked texts.
 * @param {StoryRequest['articles']} articles
 * @returns {string | null} The sentence about the second event.
 */
function secondEvent(story, english, urdu, articles = []) {
  if (articles.length < 2) return null;
  for (const [content, language] of /** @type {const} */ ([
    [english, 'en'],
    [urdu, 'ur'],
  ])) {
    const texts = articles
      .filter((article) => article.language === language)
      .map(({ title, text }) => conceptsOf(`${title}\n${text}`));
    // "Former envoy loses citizenship as US strikes Cuba" can already be two events.
    const [first, ...clauses] = content.headline.split(
      language === 'en'
        ? /[;:]\s|,? \b(?:as|while|amid|and|after)\b /
        : /[؛;:]\s| (?:جبکہ|اور|جب کہ) /,
    );
    const main = eventWords(first);
    if (texts.length < 2 || main.length < 2) continue;
    const own = texts.filter((text) => partIn(main, text) >= 0.6);
    const others = texts.filter((text) => partIn(main, text) < 0.4);
    if (own.length === 0 || others.length === 0) continue;
    const strange = [...clauses, ...sentencesOf(content.what_happened ?? '')].find((sentence) => {
      const words = eventWords(sentence);
      return (
        words.length >= (clauses.includes(sentence) ? 2 : 3) &&
        others.some((text) => partIn(words, text) >= 0.6) &&
        own.every((text) => partIn(words, text) < 0.4)
      );
    });
    if (strange) return strange;
  }
  // Gemini names the second event itself, but no report about the main event has it.
  const second = story.second_event;
  if (typeof second?.event !== 'string' || NOTHING.test(second.event.trim())) return null;
  const words = eventWords(second.event);
  if (
    words.length < 2 ||
    partIn(words, conceptsOf(`${english.headline} ${english.what_happened}`)) < 0.5
  )
    return null;
  const link = articles.find(({ id }) => id === second.connected_by);
  if (!link) return second.event;
  const text = conceptsOf(`${link.title}\n${link.text}`);
  return link.language === 'en' &&
    (partIn(words, text) < 0.4 || partIn(eventWords(english.headline), text) < 0.3)
    ? second.event
    : null;
}

const NUMBER = '\\d[\\d,]*';
const DEATH_COUNTS = [
  new RegExp(
    `(${NUMBER})(?:\\s+(?!(?:injured|wounded|hurt|missing|others? injured)\\b)[\\p{L}'’-]+){0,3}\\s+(?:(?:were|was|are|have been|had been|people)\\s+)?(?:killed|dead|died|deaths|fatalities|lost their lives)\\b`,
    'giu',
  ),
  new RegExp(
    `\\b(?:kill(?:s|ed|ing)|death toll\\D{0,30}?|deaths of)\\s+(?:at least |more than |over |about |nearly |some )?(${NUMBER})(?!\\s*(?:%|percent|years?|kilomet|km|million dollars))`,
    'giu',
  ),
  new RegExp(
    `(${NUMBER})\\s+(?:[^\\s\\d۔]+\\s+){0,3}(?:ہلاک|جاں بحق|جاں\\s?بحق|شہید|اموات|ہلاکتیں)`,
    'gu',
  ),
];
/** The numbers of deaths that a text gives in digits. @param {string} text */
const deathCounts = (text) =>
  DEATH_COUNTS.flatMap((pattern) =>
    [...text.matchAll(pattern)].map((match) => Number(match[1].replace(/,/g, ''))),
  ).filter((number) => number > 1 && number < 1e6);
const OFFICIAL =
  /\b(?:officials?|police|government|ministry|minister|authorit(?:y|ies)|army|military|rescue|PDMA|NDMA|hospital|governor|spokes\w+|civil defen[cs]e)\b|حکام|پولیس|حکومت|وزارت|وزیر|انتظامیہ|فوج|ریسکیو|پی ڈی ایم اے|این ڈی ایم اے|اسپتال|ہسپتال|ترجمان/i;

/**
 * The newest report with an official number of deaths, when its title or first sentences give one.
 * @param {StoryRequest['articles']} articles
 */
function newestOfficialDeaths(articles = []) {
  for (const { title, text, source } of [...articles].sort(
    (a, b) => b.published_ms - a.published_ms,
  )) {
    const start = [title, ...sentencesOf(text).slice(0, 4)];
    const counts = start.flatMap(deathCounts);
    if (counts.length > 0 && start.some((sentence) => OFFICIAL.test(sentence)))
      return { counts, source };
  }
  return null;
}

/**
 * A short sentence when another report gives more deaths than the official number. Names and
 * numbers are checked here.
 * @param {any} story @param {StoryRequest} request
 * @returns {{ number: number, english: string, urdu: string } | null}
 */
function higherDeaths(story, { articles = [] }) {
  if (!Number.isInteger(story.deaths) || story.deaths < 1) return null;
  const sentence = (
    /** @type {number} */ number,
    /** @type {string} */ en,
    /** @type {string} */ ur,
  ) => ({
    number,
    english: `${en} reports ${number} deaths.`,
    urdu: `${ur} کے مطابق ${number} افراد ہلاک ہوئے۔`,
  });
  const given = story.higher_deaths;
  if (
    Number.isInteger(given?.number) &&
    given.number > story.deaths &&
    isPair(given.source) &&
    articles.some(({ title, text }) => numbersIn(`${title}\n${text}`).includes(given.number))
  ) {
    return sentence(given.number, given.source.english.trim(), given.source.urdu.trim());
  }
  // A number in a title is about the event of the story. A number inside a text can be about an
  // older one.
  const [highest] = articles
    .flatMap(({ title, source }) => deathCounts(title).map((number) => ({ number, source })))
    .filter(({ number }) => number > story.deaths && number <= story.deaths * 5)
    .sort((a, b) => b.number - a.number);
  return highest ? sentence(highest.number, highest.source, highest.source) : null;
}

// Such a sentence says nothing. A short text with one fact is good enough.
const EMPTY_SENTENCE =
  /^(?:(?:more|further|additional) (?:details|information|updates)\b.*\b(?:awaited|expected|follow|emerge|available|released)|(?:no )?(?:further|other|more) details (?:were|are|have been) (?:not )?(?:given|provided|available|released|shared)|the (?:situation|story|matter|investigation) is (?:still )?(?:developing|unfolding|ongoing|under investigation)|this (?:is|was) (?:a|an) (?:important|significant|major|developing)\b[^,;]*|the (?:news|event|incident|move|announcement) (?:has )?(?:drew|drawn|attracted|gained|sparked) (?:wide |widespread |much |public )?(?:attention|interest|debate|discussion))[^,;]*\.$|^(?:مزید (?:تفصیلات|معلومات)[^،]*(?:انتظار|متوقع|جلد|نہیں)|صورتحال (?:ابھی )?(?:بدل|جاری)|یہ ایک (?:اہم|بڑی|بڑا) )[^،]*۔$/i;

// "Meanwhile" begins another event, unless the headline is about it too.
const OTHER_EVENT =
  /^(?:Meanwhile|Separately|Elsewhere|In (?:a separate|another|an unrelated)\b)|^(?:دریں اثنا|الگ سے|علیحدہ (?:سے|واقع)|ایک (?:الگ|علیحدہ)|الگ واقع|ایک اور واقع)/;

/**
 * Empty sentences and sentences about another event go in both languages together. The first
 * sentence always stays.
 * @param {string} english
 * @param {string} urdu
 * @param {string} headline
 */
function withoutEmptySentences(english, urdu, headline) {
  const [en, ur] = [sentencesOf(english), sentencesOf(urdu)];
  if (en.length !== ur.length) return { english, urdu };
  const keep = en.map(
    (sentence, index) =>
      index === 0 ||
      !(
        EMPTY_SENTENCE.test(sentence) ||
        EMPTY_SENTENCE.test(ur[index]) ||
        ((OTHER_EVENT.test(sentence) || OTHER_EVENT.test(ur[index])) &&
          partIn(eventWords(sentence), conceptsOf(headline)) < 0.25)
      ),
  );
  return {
    english: en.filter((_, index) => keep[index]).join(' '),
    urdu: ur.filter((_, index) => keep[index]).join(' '),
  };
}

const DAY_MS = 86400000;

/** The end of the given day or month, or null. @param {unknown} value "2026-02-24" or "2026-02". */
function dateMs(value) {
  const [, year, month, day] =
    /^(20\d\d)-(\d\d)(?:-(\d\d))?$/.exec(String(value ?? '').trim()) ?? [];
  if (!year) return null;
  return day
    ? Date.UTC(Number(year), Number(month) - 1, Number(day) + 1)
    : Date.UTC(Number(year), Number(month), 1);
}

/**
 * Old news in a new article: "weak" when nothing is new, and an error when the headline tells the
 * old event again.
 * After the last try such a story is weak too: an old headline must not be in the email.
 * @param {any} story
 * @param {string} headline
 * @param {number | undefined} publishedMs
 * @param {number} oldDays
 * @param {boolean} isLastTry
 */
function checkAge(story, headline, publishedMs, oldDays, isLastTry) {
  const happened = dateMs(story.event_date);
  if (happened === null || !publishedMs || publishedMs - happened <= oldDays * DAY_MS)
    return { isWeak: false };
  const newFact =
    typeof story.new_fact === 'string' && !NOTHING.test(story.new_fact.trim())
      ? story.new_fact
      : '';
  const old = conceptsOf(typeof story.old_event === 'string' ? story.old_event : '');
  const fresh = [...conceptsOf(newFact)].filter((word) => !old.has(word));
  const oldNumbers = numbersIn(typeof story.old_event === 'string' ? story.old_event : '');
  const freshNumbers = numbersIn(newFact).filter((number) => !oldNumbers.includes(number));
  if (fresh.length === 0 && freshNumbers.length === 0) return { isWeak: true };
  // The news can be a number, such as a debt of 1.7 trillion rupees.
  const headlineNumbers = numbersIn(headline);
  if (freshNumbers.some((number) => headlineNumbers.includes(number))) return { isWeak: false };
  const inHeadline = conceptsOf(headline);
  if (fresh.filter((word) => inHeadline.has(word)).length >= Math.min(2, Math.max(1, fresh.length)))
    return { isWeak: false };
  if (!isLastTry)
    throw new Error('the main event is old, and the headline does not give the new fact');
  return { isWeak: true };
}

/**
 * Checks the written stories one by one, so a fault in one story does not stop the others.
 * In the last try a faulty reading version is left out, because the short version is still good.
 * @param {string} text
 * @param {StoryRequest[]} requests
 * @param {{ isLastTry?: boolean, mayWait?: boolean, oldDays?: number }} [options] mayWait: a story
 *   that is not in this email is not saved with a fault.
 * @returns {{ stories: any[], refused: Array<{ story_ref: number, reason: string }>,
 *   weak: number[] }} weak: old news without anything new.
 */
export function validateWriting(
  text,
  requests,
  { isLastTry = false, mayWait = false, oldDays = 7 } = {},
) {
  const answers = new Map(parseList(text, 'stories').map((story) => [story?.story_ref, story]));
  /** @type {Array<{ story_ref: number, reason: string }>} */
  const refused = [];
  /** @type {number[]} */
  const weak = [];
  const stories = requests.flatMap((request) => {
    const story = answers.get(request.story_ref);
    try {
      if (!story) throw new Error('missing from the answer');
      const knownNumbers = numbersIn(request.source_text);
      const english = checkContent(story.english, 'english', knownNumbers, isLastTry);
      const urdu = checkContent(story.urdu, 'urdu', knownNumbers, isLastTry);
      // A picture with a description is not news either.
      if (
        story.kind === 'picture' ||
        checkAge(story, english.headline ?? '', request.published_ms, oldDays, isLastTry).isWeak
      ) {
        weak.push(request.story_ref);
        return [];
      }
      const full = withoutEmptySentences(
        english.what_happened ?? '',
        urdu.what_happened ?? '',
        english.headline ?? '',
      );
      const short = fitBoth(full.english, full.urdu, request.short_max);
      if (Math.max(short.english.length, short.urdu.length) > request.short_max * 1.1)
        throw new Error('short version is too long');
      if (request.needs_attribution && !ATTRIBUTION.test(`${english.headline} ${short.english}`))
        throw new Error('does not say whose claim it is');
      /** @type {{ english: string[] | null, urdu: string[] | null }} */
      let reading = { english: null, urdu: null };
      const shorts = /** @type {const} */ ([
        { ...english, what_happened: short.english },
        { ...urdu, what_happened: short.urdu },
      ]);
      // Also refused in the last try: a claim must never look like a fact.
      if (hidesClaim(story, ...shorts))
        throw new Error(
          `the headline and the first sentence must say in both languages whose claim it is: ${story.claim_by.english}`,
        );
      // Also refused in the last try: a story with two events is confusing, and it can be the
      // first one of the email.
      const strange = secondEvent(story, ...shorts, request.articles);
      if (strange)
        throw new Error(
          `${MIXED_EVENTS}. Write only about the main event of the headline, ` +
            `and leave this out: ${strange.slice(0, 100)}`,
        );
      // Also refused in the last try: English and Urdu must never name different people.
      const otherPerson = differentPeople(story, ...shorts, request.source_text);
      if (otherPerson) throw new Error(otherPerson);
      if (
        shorts.some((content) => IN_THE_WORLD.test(`${content.headline} ${content.what_happened}`))
      )
        throw new Error('"Worldwide" is not a place: name a real place or none');
      const official = newestOfficialDeaths(request.articles);
      const isOldNumber =
        Number.isInteger(story.deaths) && official && !official.counts.includes(story.deaths);
      if (isOldNumber && !isLastTry)
        throw new Error(
          `the newest official number of deaths is ${Math.max(...official.counts)} ` +
            `(${official.source}), not ${story.deaths}`,
        );
      const higher = higherDeaths(story, request);
      if (higher) {
        const saysIt =
          shorts.every((content) =>
            numbersIn(content.conflicting_reports ?? '').includes(higher.number),
          ) || shorts.every((content) => numbersIn(content.what_happened).includes(higher.number));
        if (!saysIt)
          [shorts[0].conflicting_reports, shorts[1].conflicting_reports] = [
            higher.english,
            higher.urdu,
          ];
      }
      // A number of deaths from another report says nothing in a story about a court case.
      if (
        DEATHS.test(shorts[0].conflicting_reports ?? '') &&
        !DEATHS.test(`${shorts[0].headline} ${shorts[0].what_happened}`)
      )
        shorts.forEach((content) => {
          content.conflicting_reports = null;
        });
      let note =
        spaceInCountry(...shorts) ??
        missingFact(story, ...shorts, request.source_text) ??
        unequalFact(story, ...shorts);
      if (note && (!isLastTry || mayWait)) throw new Error(note);
      try {
        reading = checkReading(story, request, knownNumbers, isLastTry);
      } catch (error) {
        if (!isLastTry) throw error;
        note = `${note ? `${note}; ` : ''}saved without reading version: ${/** @type {Error} */ (error).message}`;
      }
      const changed =
        typeof story.what_changed === 'string' && !NOTHING.test(story.what_changed.trim())
          ? story.what_changed.trim().slice(0, 300)
          : '';
      // Saved with the text, for the last check of the section and to find the same story again.
      const names = (Array.isArray(story.names) ? story.names : []).filter(isPair).slice(0, 12);
      const facts = (/** @type {'english' | 'urdu'} */ language) => ({
        place: hasPlace(story) ? story.place[language].trim().slice(0, 80) : null,
        names: names.map((/** @type {any} */ pair) => pair[language].trim().slice(0, 80)),
      });
      return [
        {
          story_ref: request.story_ref,
          category: SECTIONS.includes(story.section) ? story.section : null,
          what_changed:
            request.has_previous && changed && inventedNumbers(changed, knownNumbers).length === 0
              ? changed
              : null,
          english: {
            ...shorts[0],
            reading: reading.english,
            kind: story.kind === 'reaction' ? 'reaction' : 'event',
            ...facts('english'),
          },
          urdu: { ...shorts[1], reading: reading.urdu, ...facts('urdu') },
          note,
        },
      ];
    } catch (error) {
      refused.push({ story_ref: request.story_ref, reason: /** @type {Error} */ (error).message });
      return [];
    }
  });
  return { stories, refused, weak };
}
