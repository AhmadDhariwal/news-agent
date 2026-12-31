// Checks places, people, deaths, claims, and second events in written stories.
import { toAsciiDigits } from '../matching/dedupe.js';
import { areOtherNames, conceptsOf, looksLikePerson, placesOf } from '../matching/match.js';
import { allCountries, countriesIn, countryById, readCountries } from '../places/countries.js';
import { isPlaceInPakistan, namesPakistan } from '../places/pakistan.js';
import { isVaguePlace } from '../places/story-place.js';
import { numbersIn, numbersOnOneSide, sentencesOf, unequalNumbers } from '../text/check-text.js';
import { normalizeTitle } from '../text/normalize.js';
import { ATTRIBUTION, NOTHING, URDU_ATTRIBUTION } from './writing-schema.js';

export const DEATHS = /\b(?:kill(?:s|ed|ing)?|dead|die[sd]?|deaths?|casualties|fatalities)\b/i;
const COUNTED_DEATHS =
  /\b(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?)\b(?:\W+\w+){0,4}\W+(?:killed|dead|died|deaths?|fatalities)\b|\b(?:killed|killing|death toll|deaths?)\b(?:\W+\w+){0,4}\W+(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten)\b|(?:\d+|دو|تین|چار|پانچ|چھ|سات|آٹھ|نو|دس)\s+(?:\S+\s+){0,3}(?:ہلاک|جاں بحق|جان کی بازی|موت|اموات|کی جان)/i;

// What the reader must find in the short version: the subject of a reaction, and the death count.
// Returns what is missing, or null.
export function missingFact(story, english, urdu, source) {
  const short = `${english.headline} ${english.what_happened}`;
  if (story.kind === 'reaction') {
    let reactionTo = '';
    if (typeof story.reaction_to === 'string') reactionTo = story.reaction_to;
    const subject = [...conceptsOf(reactionTo)];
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

// True when a text has the name, also with another ending: "Houthi" and "Houthis".
// "Havana, Cuba" needs both parts.
function hasName(text, name) {
  const wordsOf = (value) =>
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
      let targets = part;
      if (long.length > 0) targets = long;
      return targets.some((word) => {
        let stem = word;
        if (word.length > 3) stem = word.slice(0, -1);
        return words.some((other) => other.startsWith(stem));
      });
    });
}

export const isPair = (pair) =>
  [pair?.english, pair?.urdu].every(
    (name) => typeof name === 'string' && name.trim() !== '' && !NOTHING.test(name.trim()),
  );

// "Worldwide" is not a place.
export const hasPlace = (story) =>
  isPair(story.place) && !isVaguePlace(story.place.english) && !isVaguePlace(story.place.urdu);

const URDU_LETTER_NAMES = Object.fromEntries(
  (
    'A:اے B:بی C:سی D:ڈی E:ای F:ایف G:جی H:ایچ I:آئی J:جے K:کے L:ایل M:ایم ' +
    'N:این O:او P:پی Q:کیو R:آر S:ایس T:ٹی U:یو V:وی W:ڈبلیو X:ایکس Y:وائی Z:زیڈ'
  )
    .split(' ')
    .map((pair) => pair.split(':')),
);
const initialsOf = (name) => (name.match(/(?<![\p{L}])\p{Lu}(?=\p{Ll})/gu) ?? []).join('');

// "ISPR", "آئی ایس پی آر" and "Inter-Services Public Relations" are one name.
function hasShortName(text, name) {
  const short = /^[A-Z]{2,}$/.test(name.trim()) ? name.trim() : initialsOf(name);
  if (short.length < 3) return false;
  const inUrdu = Array.from(short, (letter) => URDU_LETTER_NAMES[letter] ?? letter).join(' ');
  return (
    new RegExp(`\\b${short}\\b`).test(text) ||
    initialsOf(text).includes(short) ||
    normalizeTitle(text).includes(normalizeTitle(inUrdu))
  );
}

// A claim of one side needs its name and a word such as "say" in the headline and first sentence.
// In the last try one place is enough in each language: the headline or any sentence.
export function hidesClaim(story, english, urdu, { isAnywhereEnough = false } = {}) {
  // What a side says about its own action, such as "we bombed Havana", is not disputed.
  if (!isPair(story.claim_by) || story.claim_about === 'own_reason') return false;
  if (isAnywhereEnough) {
    const namesSource = ({ headline, what_happened }, name, verb) =>
      [headline, ...sentencesOf(what_happened)].some(
        (text, index) =>
          (hasName(text, name) || hasShortName(text, story.claim_by.english)) &&
          // "23 killed: ISPR" in a headline also says who claims it.
          (verb.test(text) || (index === 0 && /[:：]/.test(text))),
      );
    return !(
      namesSource(english, story.claim_by.english, ATTRIBUTION) &&
      namesSource(urdu, story.claim_by.urdu, URDU_ATTRIBUTION)
    );
  }
  return (
    [english.headline, sentencesOf(english.what_happened)[0] ?? ''].some(
      (text) => !hasName(text, story.claim_by.english) || !ATTRIBUTION.test(text),
    ) ||
    [urdu.headline, sentencesOf(urdu.what_happened)[0] ?? ''].some(
      (text) => !hasName(text, story.claim_by.urdu) || !URDU_ATTRIBUTION.test(text),
    )
  );
}

// Gemini knows who had an office before, and can write that name instead of the one in the source.
// Refused in the last try too, so the story keeps the original text of one report.
export function differentPeople(story, english, urdu, source) {
  const en = `${english.headline} ${english.what_happened}`;
  let names = [];
  if (Array.isArray(story.names)) names = story.names;
  const other = names
    .filter(isPair)
    .find(
      (pair) =>
        hasName(en, pair.english) &&
        !hasName(source, pair.english) &&
        areOtherNames(pair.english, pair.urdu),
    );
  if (!other) return null;
  return `the two languages name different people: ${other.english} and ${other.urdu}. Use the name in the source`;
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

// Finds a text that puts the Moon, Mars or space "in" a country, such as
// "moon missions in the United States" or "امریکا میں چاند کے مشنز".
// Phrases such as "the US space agency" or "launched from Florida" stay allowed.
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

// The place, and names and numbers that only one language has.
export function unequalFact(story, english, urdu) {
  const [en, ur] = [english, urdu].map((content) => `${content.headline} ${content.what_happened}`);
  // A reader in Pakistan knows where Rawalpindi is, and that a petrol price is for Pakistan.
  // "The American government" also says where: a country counts in every form.
  const isPlaceIn = (text, place) =>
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
  ) {
    return (
      `the short version does not say in both languages where it happened: ${story.place.english}. ` +
      'If somebody only spoke there, it is not the place: use the place of the event, or null'
    );
  }
  let names = [];
  if (Array.isArray(story.names)) names = story.names;
  const name = names
    .filter(isPair)
    .find((pair) => hasName(en, pair.english) !== hasName(ur, pair.urdu));
  if (name) return `only one language of the short version names ${name.english}`;
  const numbers = unequalNumbers(en, ur);
  if (numbers.length > 0) {
    return `only one language of the short version has the number ${numbers[0]}`;
  }
  return unequalDates(en, ur);
}

// Known cities and provinces. "Karachi" and "Sindh" do not contradict each other.
const CITIES = new Set(['karachi', 'lahore', 'peshawar', 'quetta', 'delhi', 'mumbai']);
const PROVINCES = new Set(['punjab', 'sindh', 'balochistan', 'kp', 'gilgit', 'kashmir']);
const placeKind = (place) => {
  if (CITIES.has(place)) return 'city';
  if (PROVINCES.has(place)) return 'province';
  return countryById(place) ? 'country' : 'other';
};

function differentPlaces(story, en, ur) {
  if (hasPlace(story)) {
    const [left, right] = [countriesIn(story.place.english), countriesIn(story.place.urdu)];
    const isOther = left.length > 0 && right.length > 0 && !left.some((id) => right.includes(id));
    const [city, urduCity] = [story.place.english, story.place.urdu].map(
      (place) => place.split(/[,،]/)[0],
    );
    if (isOther || areOtherNames(city, urduCity)) return [story.place.english, story.place.urdu];
  }
  const [left, right] = [placesOf(en), placesOf(ur)];
  const onlyEnglish = left.filter((place) => !right.includes(place));
  const onlyUrdu = right.filter((place) => !left.includes(place));
  for (const place of onlyEnglish) {
    const other = onlyUrdu.find((one) => placeKind(one) === placeKind(place));
    if (other && placeKind(place) !== 'other') return [place, other];
  }
  return null;
}

// What makes a text wrong in the last try: the two languages contradict each other (two different
// people, places, dates or numbers), or one language has a fact that is not in the source.
// A fact from the source that only one language has is no contradiction. Returns the reason or null.
export function contradiction(story, english, urdu, source, publishedMs = []) {
  const [en, ur] = [english, urdu].map((content) => `${content.headline} ${content.what_happened}`);
  const dates = unequalDates(en, ur, { onlyDifferent: true });
  if (dates) return dates;
  const places = differentPlaces(story, en, ur);
  if (places) return `the two languages name different places: ${places.join(' and ')}`;

  const isInSource = (pair) =>
    [pair.english, pair.urdu].some(
      (name) =>
        hasName(source, name) || countriesIn(name).some((id) => countriesIn(source).includes(id)),
    ) || hasShortName(source, pair.english);
  if (hasPlace(story)) {
    const [city, urduCity] = [story.place.english, story.place.urdu].map(
      (place) => place.split(/[,،]/)[0],
    );
    if (
      hasName(en, city) !== hasName(ur, urduCity) &&
      !isInSource({ english: city, urdu: urduCity })
    ) {
      return `only one language names the place ${city}, and it is not in the source`;
    }
  }
  const names = (Array.isArray(story.names) ? story.names : []).filter(isPair);
  const onlyEnglish = names.filter((pair) => hasName(en, pair.english) && !hasName(ur, pair.urdu));
  const onlyUrdu = names.filter((pair) => !hasName(en, pair.english) && hasName(ur, pair.urdu));
  const invented = [...onlyEnglish, ...onlyUrdu].find((pair) => !isInSource(pair));
  if (invented) {
    return `only one language names ${invented.english}, and it is not in the source`;
  }
  const [person, other] = [onlyEnglish, onlyUrdu].map((pairs) =>
    pairs.find((pair) => looksLikePerson(pair.english)),
  );
  if (person && other) {
    return `the two languages name different people: ${person.english} and ${other.english}`;
  }

  // Dates were compared above. A year in one text says nothing about a price in the other one.
  const [left, right] = numbersOnOneSide(withoutDates(en), withoutDates(ur));
  if (left.length > 0 && right.length > 0) {
    return `the two languages give different numbers: ${left[0]} and ${right[0]}`;
  }
  const known = [...numbersIn(source), ...publishedMs.map((ms) => dayInPakistan(ms).day)];
  const unknown = numbersOnOneSide(en, ur)
    .flat()
    .find((number) => number < 10 && !known.includes(number));
  if (unknown !== undefined) {
    return `only one language has the number ${unknown}, and it is not in the source`;
  }
  return null;
}

// Days of the week and MONTH_NAMES in both languages. In Urdu a day counts only with "کو",
// "کے روز", "بروز" or a time of the day, because "ہفتہ" is also a week and "پیر" also a saint.
const WEEKDAY_NAMES = [
  ['monday', 'پیر'],
  ['tuesday', 'منگل'],
  ['wednesday', 'بدھ'],
  ['thursday', 'جمعرات'],
  ['friday', 'جمع(?:ہ|ے)'],
  ['saturday', 'ہفت(?:ہ|ے)'],
  ['sunday', 'اتوار'],
];
const MONTH_NAMES = [
  ['january', 'جنوری'],
  ['february', 'فروری'],
  ['march', 'مارچ'],
  ['april', 'اپریل'],
  ['may', 'مئی'],
  ['june', 'جون'],
  ['july', 'جولائی'],
  ['august', 'اگست'],
  ['september', 'ستمبر'],
  ['october', 'اکتوبر'],
  ['november', 'نومبر'],
  ['december', 'دسمبر'],
];
const URDU_DAY_END = '\\s*(?:کو|کے روز|کے دن|کی (?:صبح|شام|رات|دوپہر)|سے)';

function datesIn(text, language) {
  const found = new Set();
  for (const [english, urdu] of WEEKDAY_NAMES) {
    const day =
      language === 'en'
        ? new RegExp(`\\b${english}s?\\b`, 'i')
        : new RegExp(
            `(?:^|\\s)(?:(?:بروز|بہ روز)\\s+${urdu}|${urdu}${URDU_DAY_END})(?:\\s|$|[۔،])`,
          );
    if (day.test(text)) found.add(english);
  }
  for (const [english, urdu] of MONTH_NAMES) {
    // An English month needs a day or a year beside it: "may" and "march" are also verbs.
    const month =
      language === 'en'
        ? new RegExp(`\\b\\d{1,2}\\s+${english}\\b|\\b${english}\\s+\\d{1,4}\\b`, 'i')
        : new RegExp(`(?:^|\\s)${urdu}(?:\\s|$|[۔،])`);
    if (month.test(text)) found.add(english);
  }
  return found;
}

const MONTH_PATTERN = MONTH_NAMES.flatMap(([english, urdu]) => [
  `${english.slice(0, 3)}(?:${english.slice(3)})?\\b\\.?`,
  urdu,
]).join('|');
const DAY_AND_MONTH = new RegExp(
  `(?<![\\d.])(\\d{1,2})(?:st|nd|rd|th)?(?: of)?\\s+(${MONTH_PATTERN})(?:[,،]?\\s+((?:19|20)\\d\\d))?|` +
    `(?<!\\p{L})(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:[,،]?\\s+((?:19|20)\\d\\d))?`,
  'giu',
);
const YEAR_ALONE = /(?<![\d.,])((?:19|20)\d\d)(?![\d%]|[.,]\d)/g;
const monthNumber = (word) =>
  1 +
  MONTH_NAMES.findIndex(
    ([english, urdu]) => word === urdu || english.slice(0, 3) === word.toLowerCase().slice(0, 3),
  );
const dayInPakistan = (ms) => {
  const date = new Date(ms + 5 * 3600000);
  return { day: date.getUTCDate(), month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
};

// All dates with a day and a month: "31 December 2026", "December 31" and "31 دسمبر".
function replaceDates(text, change) {
  return toAsciiDigits(text).replace(DAY_AND_MONTH, (part, d1, m1, y1, m2, d2, y2) =>
    change(part, { day: Number(d1 ?? d2), month: monthNumber(m1 ?? m2), year: Number(y1 ?? y2) }),
  );
}
const withoutDates = (text) => replaceDates(text, () => ' ; ').replace(YEAR_ALONE, ' ; ');

// The publication day of a report is given to Gemini, so "on 31 December 2026" is not invented when
// the report itself says only "today". Every other date must be in the source.
export function withoutPublishedDates(text, publishedMs) {
  const days = publishedMs.map(dayInPakistan);
  const isPublished = ({ day, month, year }) =>
    days.some(
      (own) => own.day === day && own.month === month && (Number.isNaN(year) || own.year === year),
    );
  return replaceDates(text, (part, date) => (isPublished(date) ? ' ; ' : part)).replace(
    YEAR_ALONE,
    (part, year) => (days.some((own) => own.year === Number(year)) ? ' ; ' : part),
  );
}

// Two different days of the same month, such as "30 December" and "31 دسمبر".
function differentDays(english, urdu) {
  const [en, ur] = [english, urdu].map((text) => {
    const found = [];
    replaceDates(text, (part, date) => {
      found.push(date);
      return part;
    });
    return found;
  });
  const isIn = (list, one) =>
    list.some((other) => other.day === one.day && other.month === one.month);
  const left = en.find((one) => !isIn(ur, one));
  const right = ur.find((one) => !isIn(en, one));
  if (!left || !right) return null;
  const name = ({ day, month }) => {
    const [word] = MONTH_NAMES[month - 1];
    return `${day} ${word[0].toUpperCase()}${word.slice(1)}`;
  };
  return `the two languages give different dates: ${name(left)} and ${name(right)}`;
}

// A day or a month that only one language names, or two different ones.
export function unequalDates(english, urdu, { onlyDifferent = false } = {}) {
  const [en, ur] = [datesIn(english, 'en'), datesIn(urdu, 'ur')];
  const onlyEnglish = [...en].filter((day) => !ur.has(day));
  const onlyUrdu = [...ur].filter((day) => !en.has(day));
  const name = (day) => day[0].toUpperCase() + day.slice(1);
  if (onlyEnglish.length > 0 && onlyUrdu.length > 0)
    return `the two languages give different dates: ${name(onlyEnglish[0])} and ${name(onlyUrdu[0])}`;
  const otherDays = differentDays(english, urdu);
  if (otherDays) return otherDays;
  if (!onlyDifferent && (onlyEnglish.length > 0 || onlyUrdu.length > 0))
    return `only one language of the short version gives the date ${name([...onlyEnglish, ...onlyUrdu][0])}`;
  return null;
}

// A strong verb for something that lasted only a short time: "X blocks Y" when access was cut for
// two hours and is back.
const STRONG_EN =
  /\b(?:blocks?|blocked|bans?|banned|shuts? down|halts?|halted|suspends?|suspended|cuts? off|grounds?|grounded)\b/i;
const STRONG_UR = /بلاک|پابندی|معطل|بند کر دی/;
const CLEAR_SHORT_EN =
  /\b(?:brief(?:ly)?|for (?:a few |several |about |nearly |around |almost )?(?:(?:an?|one|two|three|four|five|six|[1-6]) hours?|(?:\d+|a few|several|one|two|three|four|five|ten|fifteen|twenty|thirty) minutes?)|(?:hours?|minutes?)-long|(?:was|were|has been|have been|is|are) (?:restored|resumed|reopened|lifted|reinstated)|(?:later|soon|again|now|already) (?:restored|resumed|reopened|lifted|reinstated|back)|(?:is|are|was|were) back\b|back (?:online|up|to normal|in service))\b/i;
const SOFT_SHORT_EN =
  /\b(?:temporar(?:y|ily)|for (?:about |nearly |around |almost )?(?:\d+\s+)?hours?)\b/i;
const CLEAR_SHORT_UR =
  /کچھ دیر|چند (?:گھنٹ|منٹ)|مختصر|(?:ایک|دو|تین|چار|پانچ|چھ|[1-6])\s*گھنٹ|\d+\s*منٹ|بحال|دوبارہ (?:کھول|شروع)|پابندی (?:ختم|ہٹا)/;
const SOFT_SHORT_UR = /عارضی|\d+\s*گھنٹ/;
const BRIEF_HEADLINE_EN =
  /\b(?:brief(?:ly)?|temporar(?:y|ily)|short(?:ly)?|for (?:\d+|a few|several|an?|one|two|three|four|five|six) (?:minutes?|hours?|days?)|(?:hours?|minutes?|day)-long|restor\w*|resum\w*|reopen\w*|lift\w*|reinstat\w*|overnight|tonight|today|this weekend|during|until|(?:on|for|over) (?:new year(?:['’]s)?(?: eve)?|eid|ashura|muharram|christmas|independence day|election day|monday|tuesday|wednesday|thursday|friday|saturday|sunday|the weekend|\d{1,2}\s+\w+|\w+\s+\d{1,2}))\b/i;
const BRIEF_HEADLINE_UR =
  /عارضی|کچھ دیر|چند (?:گھنٹ|منٹ)|مختصر|بحال|آج رات|رات بھر|ایک دن|\d+\s*(?:گھنٹ|منٹ|دن)|نئے سال|نیو ایئر|عید|محرم|عاشورہ|دوران|تک/;
const PERSON_OBJECT_EN =
  /\b(?:suspends?|suspended)\s+(?:[\w'-]+\s+){0,2}(?:officers?|officials?|staff|workers?|employees?|police\w*|constables?|inspectors?|doctors?|teachers?|judges?|ministers?|players?|coaches?|members?|pilots?|drivers?|chiefs?|heads?|directors?|managers?|superintendents?)\b/i;
const PERSON_OBJECT_UR =
  /(?:افسران|اہلکار|ملازمین|عملے|وزیر|جج|کھلاڑی|کوچ|ڈاکٹر|اساتذہ).{0,20}معطل/;
const PLACE_ROUTE_EN =
  /\b(?:road|highway|motorway|street|bridge|border|crossing|airport|airspace|runway|railway|port|school|market|shop)s?\b/i;
const PLACE_ROUTE_UR = /سڑک|شاہراہ|موٹروے|پل|سرحد|بارڈر|ایئرپورٹ|فضائی حدود|اسکول|بازار/;
const ACTION_REF_EN = {
  ban: /\b(?:ban|restriction|curb|order|measure|prohibition|it)\b/i,
  ground: /\b(?:flights?|planes?|aircraft|fleet|grounding|service|services|they|it)\b/i,
  person: /\b(?:suspension|reinstat\w*|officers?|officials?|staff|they|he|she)\b/i,
  access:
    /\b(?:access|service|services|platform|app|site|website|system|network|outage|block|blocking|shutdown|halt|suspension|restriction|curb|cut|it)\b/i,
};
const ACTION_REF_UR = {
  ban: /پابندی|حکم|یہ|اسے/,
  person: /معطلی|افسران|اہلکار|انہیں/,
  access: /رسائی|سروس|ایپ|نظام|بلاک|بندش|معطلی|یہ|اسے/,
};

function actionKind(headline, language) {
  if (language === 'ur') {
    if (PERSON_OBJECT_UR.test(headline)) return 'person';
    if (/پابندی/.test(headline)) return 'ban';
    return 'access';
  }
  if (PERSON_OBJECT_EN.test(headline)) return 'person';
  if (/\b(?:bans?|banned)\b/i.test(headline)) return 'ban';
  if (/\b(?:grounds?|grounded)\b/i.test(headline)) return 'ground';
  return 'access';
}

// True when a sentence with a short-time phrase belongs to the same action as the headline.
function sameHeadlineAction(headline, sentence, language) {
  const placeRoute = language === 'ur' ? PLACE_ROUTE_UR : PLACE_ROUTE_EN;
  if (placeRoute.test(sentence) && !placeRoute.test(headline)) return false;
  const headWords = eventWords(headline).filter((word) => !word.startsWith('place:'));
  const sentWords = new Set(eventWords(sentence).filter((word) => !word.startsWith('place:')));
  if (headWords.some((word) => sentWords.has(word))) return true;
  const kind = actionKind(headline, language);
  const ref = language === 'ur' ? ACTION_REF_UR[kind] : ACTION_REF_EN[kind];
  return ref.test(sentence);
}

// The headline says more than the text: a short stop is written as a lasting one.
// When onlyClear is true, only an obviously brief or already undone stop is refused.
export function overstatedHeadline(english, urdu, { onlyClear = false } = {}) {
  const isShort = (content, language, strong, clear, soft, briefHeadline) => {
    const headline = content?.headline ?? '';
    if (!strong.test(headline) || briefHeadline.test(headline)) return false;
    return sentencesOf(content?.what_happened ?? '').some(
      (sentence) =>
        (clear.test(sentence) || (!onlyClear && soft.test(sentence))) &&
        sameHeadlineAction(headline, sentence, language),
    );
  };
  if (
    isShort(english, 'en', STRONG_EN, CLEAR_SHORT_EN, SOFT_SHORT_EN, BRIEF_HEADLINE_EN) ||
    isShort(urdu, 'ur', STRONG_UR, CLEAR_SHORT_UR, SOFT_SHORT_UR, BRIEF_HEADLINE_UR)
  ) {
    return 'the headline is stronger than the text: it was only for a short time or is already back, so the headline must say so';
  }
  return null;
}

// Capitalised words inside a sentence: names of people, places and organisations.
const NAMES_EN = /(?<=[a-z,;]\s+|\s(?:the|of|in|at|by|for|to|and)\s+)[A-Z][\p{L}'’-]+/gu;

// What "Why it matters" names, but neither the story nor the source explains: a person, an
// organisation or a country. Pakistan is allowed when the story is in the Pakistan section or its
// place is in Pakistan, and the country of the story's own place is also allowed.
export function unexplainedInWhy(content, { section = null, place = null, source = '' } = {}) {
  const why = content.why_it_matters ?? '';
  if (!why) return null;
  const story = [content.headline, content.what_happened, ...(content.reading ?? [])]
    .filter(Boolean)
    .join(' ');
  const storyPlace = place ?? content.place ?? '';
  const allowedCountries = new Set([
    ...countriesIn(story),
    ...countriesIn(source),
    ...countriesIn(storyPlace),
  ]);
  if (
    section === 'pakistan' ||
    (storyPlace && isPlaceInPakistan(String(storyPlace))) ||
    namesPakistan(story)
  ) {
    allowedCountries.add('pakistan');
  }
  const country = countriesIn(why).find((value) => !allowedCountries.has(value));
  if (country) return country;
  const allowedText = [
    story,
    source,
    storyPlace,
    ...[...allowedCountries].map((id) => countryById(id)?.name ?? ''),
  ]
    .filter(Boolean)
    .join(' ');
  const name = [...why.matchAll(NAMES_EN)]
    .map(([word]) => word)
    .find(
      (word) =>
        !hasName(allowedText, word) && !countriesIn(word).some((id) => allowedCountries.has(id)),
    );
  return name ?? null;
}

const CONTRAST_EN =
  /\b(?:sa(?:id|ys?)|report(?:s|ed)?|according to|claim(?:s|ed)?|put|puts|gave|gives|differ\w*|while|whereas|but|however|other|another|den(?:y|ies|ied)|disput\w*|contradict\w*)\b/i;
const CONTRAST_UR = /کے مطابق|کہنا|کہا|دعو|جبکہ|لیکن|تاہم|تردید|مختلف|دوسر/;

// "Reports differ" must give different facts about the main event of this story. A text about
// another event, or one without anybody reporting something else, is left out.
export function isOtherReport(conflicting, content, language) {
  if (!conflicting) return false;
  const contrast = language === 'urdu' ? CONTRAST_UR : CONTRAST_EN;
  if (!contrast.test(conflicting)) return true;
  const main = conceptsOf(`${content.headline} ${content.what_happened}`);
  const words = eventWords(conflicting);
  const sameEvent =
    words.some((word) => main.has(word)) ||
    numbersIn(conflicting).some((value) => numbersIn(content.what_happened ?? '').includes(value));
  return !sameEvent;
}

export const IN_THE_WORLD =
  /\b(?:in|at|across) (?:Worldwide|Global(?:ly)?|International|Various (?:countries|places|locations))\b|(?:عالمی سطح|دنیا بھر|بین الاقوامی) میں میں/i;
const COUNTRY_CONCEPTS = new Set(allCountries().map(({ id }) => id));
// The words that tell one event from another. A country alone does not: two events can both be in
// Cuba.
const eventWords = (text) => [...conceptsOf(text)].filter((word) => !COUNTRY_CONCEPTS.has(word));
const partIn = (words, text) =>
  words.filter((word) => text.has(word)).length / Math.max(1, words.length);

// One story is about one main event. A sentence that only another report supports, a report that
// says nothing about the headline, is a second event. It may stay when a report about the headline
// also tells it. Returns the sentence about the second event, or null.
export function secondEvent(story, english, urdu, articles = []) {
  if (articles.length < 2) return null;
  for (const [content, language] of [
    [english, 'en'],
    [urdu, 'ur'],
  ]) {
    const texts = articles
      .filter((article) => article.language === language)
      .map(({ title, text }) => conceptsOf(`${title}\n${text}`));
    // "Former envoy loses citizenship as US strikes Cuba" can already be two events.
    let splitPattern = /[؛;:]\s| (?:جبکہ|اور|جب کہ) /;
    if (language === 'en') splitPattern = /[;:]\s|,? \b(?:as|while|amid|and|after)\b /;
    const [first, ...clauses] = content.headline.split(splitPattern);
    const main = eventWords(first);
    if (texts.length < 2 || main.length < 2) continue;
    const own = texts.filter((text) => partIn(main, text) >= 0.6);
    const others = texts.filter((text) => partIn(main, text) < 0.4);
    if (own.length === 0 || others.length === 0) continue;
    const strange = [...clauses, ...sentencesOf(content.what_happened ?? '')].find((sentence) => {
      const words = eventWords(sentence);
      let minWords = 3;
      if (clauses.includes(sentence)) minWords = 2;
      return (
        words.length >= minWords &&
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
  ) {
    return null;
  }
  const link = articles.find(({ id }) => id === second.connected_by);
  if (!link) return second.event;
  const text = conceptsOf(`${link.title}\n${link.text}`);
  const linkMissesEvent =
    partIn(words, text) < 0.4 || partIn(eventWords(english.headline), text) < 0.3;
  if (link.language === 'en' && linkMissesEvent) return second.event;
  return null;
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
// The numbers of deaths that a text gives in digits.
const deathCounts = (text) =>
  DEATH_COUNTS.flatMap((pattern) =>
    [...text.matchAll(pattern)].map((match) => Number(match[1].replace(/,/g, ''))),
  ).filter((number) => number > 1 && number < 1e6);
const OFFICIAL =
  /\b(?:officials?|police|government|ministry|minister|authorit(?:y|ies)|army|military|rescue|PDMA|NDMA|hospital|governor|spokes\w+|civil defen[cs]e)\b|حکام|پولیس|حکومت|وزارت|وزیر|انتظامیہ|فوج|ریسکیو|پی ڈی ایم اے|این ڈی ایم اے|اسپتال|ہسپتال|ترجمان/i;

// The newest report with an official number of deaths, when its title or first sentences give one.
export function newestOfficialDeaths(articles = []) {
  for (const { title, text, source } of [...articles].sort(
    (a, b) => b.published_ms - a.published_ms,
  )) {
    const start = [title, ...sentencesOf(text).slice(0, 4)];
    const counts = start.flatMap(deathCounts);
    if (counts.length > 0 && start.some((sentence) => OFFICIAL.test(sentence))) {
      return { counts, source };
    }
  }
  return null;
}

// A short sentence when another report gives more deaths than the official number.
// Names and numbers are checked here.
export function higherDeaths(story, { articles = [] }) {
  if (!Number.isInteger(story.deaths) || story.deaths < 1) return null;
  const sentence = (number, en, ur) => ({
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
  if (!highest) return null;
  return sentence(highest.number, highest.source, highest.source);
}

// Such a sentence says nothing. A short text with one fact is good enough.
const EMPTY_SENTENCE =
  /^(?:(?:more|further|additional) (?:details|information|updates)\b.*\b(?:awaited|expected|follow|emerge|available|released)|(?:no )?(?:further|other|more) details (?:were|are|have been) (?:not )?(?:given|provided|available|released|shared)|the (?:situation|story|matter|investigation) is (?:still )?(?:developing|unfolding|ongoing|under investigation)|this (?:is|was) (?:a|an) (?:important|significant|major|developing)\b[^,;]*|the (?:news|event|incident|move|announcement) (?:has )?(?:drew|drawn|attracted|gained|sparked) (?:wide |widespread |much |public )?(?:attention|interest|debate|discussion))[^,;]*\.$|^(?:مزید (?:تفصیلات|معلومات)[^،]*(?:انتظار|متوقع|جلد|نہیں)|صورتحال (?:ابھی )?(?:بدل|جاری)|یہ ایک (?:اہم|بڑی|بڑا) )[^،]*۔$/i;

// "Meanwhile" begins another event, unless the headline is about it too.
const OTHER_EVENT =
  /^(?:Meanwhile|Separately|Elsewhere|In (?:a separate|another|an unrelated)\b)|^(?:دریں اثنا|الگ سے|علیحدہ (?:سے|واقع)|ایک (?:الگ|علیحدہ)|الگ واقع|ایک اور واقع)/;

// Empty sentences and sentences about another event go in both languages together.
// The first sentence always stays.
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
