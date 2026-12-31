// Checks places, people, deaths, claims, and second events in written stories.
import { areOtherNames, conceptsOf, placesOf } from '../matching/match.js';
import { allCountries, countriesIn, readCountries } from '../places/countries.js';
import { isVaguePlace } from '../places/story-place.js';
import { numbersIn, sentencesOf, unequalNumbers } from '../text/check-text.js';
import { normalizeTitle } from '../text/normalize.js';
import { ATTRIBUTION, NOTHING, URDU_ATTRIBUTION } from './writing-schema.js';

export const DEATHS = /\b(?:kill(?:s|ed|ing)?|dead|die[sd]?|deaths?|casualties|fatalities)\b/i;
const COUNTED_DEATHS =
  /\b(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?)\b(?:\W+\w+){0,4}\W+(?:killed|dead|died|deaths?|fatalities)\b|\b(?:killed|killing|death toll|deaths?)\b(?:\W+\w+){0,4}\W+(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten)\b|(?:\d+|دو|تین|چار|پانچ|چھ|سات|آٹھ|نو|دس)\s+(?:\S+\s+){0,3}(?:ہلاک|جاں بحق|جان کی بازی|موت|اموات|کی جان)/i;

/**
 * What the reader must find in the short version: the subject of a reaction, and the number of
 * deaths.
 * @param {any} story @param {any} english @param {any} urdu Checked texts. @param {string} source
 * @returns {string | null} What is missing.
 */
export function missingFact(story, english, urdu, source) {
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
export const isPair = (pair) =>
  [pair?.english, pair?.urdu].every(
    (name) => typeof name === 'string' && name.trim() !== '' && !NOTHING.test(name.trim()),
  );

/** "Worldwide" is not a place. @param {any} story */
export const hasPlace = (story) =>
  isPair(story.place) && !isVaguePlace(story.place.english) && !isVaguePlace(story.place.urdu);

/**
 * A claim of one side needs its name and a word such as "say" in the headline and in the first
 * sentence.
 * @param {any} story
 * @param {any} english
 * @param {any} urdu Checked texts.
 */
export function hidesClaim(story, english, urdu) {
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
export function differentPeople(story, english, urdu, source) {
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
export function spaceInCountry(english, urdu) {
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
export function unequalFact(story, english, urdu) {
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

export const IN_THE_WORLD =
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
 * says nothing about the headline, is a second event. It may stay when a report about the headline
 * also tells it.
 * @param {any} story
 * @param {any} english
 * @param {any} urdu Checked texts.
 * @param {import('./writing-validation.js').StoryRequest['articles']} articles
 * @returns {string | null} The sentence about the second event.
 */
export function secondEvent(story, english, urdu, articles = []) {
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
 * @param {import('./writing-validation.js').StoryRequest['articles']} articles
 */
export function newestOfficialDeaths(articles = []) {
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
 * @param {any} story @param {import('./writing-validation.js').StoryRequest} request
 * @returns {{ number: number, english: string, urdu: string } | null}
 */
export function higherDeaths(story, { articles = [] }) {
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
export function withoutEmptySentences(english, urdu, headline) {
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
