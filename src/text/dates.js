// Reads dates in English and Urdu texts, and decides which day of an event is certain.
import { toAsciiDigits } from '../matching/dedupe.js';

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
const FIRST_OF_MONTH = new RegExp(`(?<!\\p{L})یکم(?=\\s+(?:${MONTH_PATTERN}))`, 'giu');
const YEAR_ALONE = /(?<![\d.,])((?:19|20)\d\d)(?![\d%]|[.,]\d)/g;
const monthNumber = (word) =>
  1 +
  MONTH_NAMES.findIndex(
    ([english, urdu]) => word === urdu || english.slice(0, 3) === word.toLowerCase().slice(0, 3),
  );
// All dates with a day and a month: "31 December 2026", "December 31" and "31 دسمبر".
export function replaceDates(text, change) {
  return (
    toAsciiDigits(text)
      // "یکم جنوری" is 1 January.
      .replace(FIRST_OF_MONTH, '1')
      .replace(DAY_AND_MONTH, (part, d1, m1, y1, m2, d2, y2) =>
        change(part, {
          day: Number(d1 ?? d2),
          month: monthNumber(m1 ?? m2),
          year: Number(y1 ?? y2),
        }),
      )
  );
}
export const withoutDates = (text) => replaceDates(text, () => ' ; ').replace(YEAR_ALONE, ' ; ');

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

// Where a source is. "Today" in a text of the White House is the day in Washington, which is often
// one day before the day in Pakistan.
const SOURCE_ZONES = {
  'white-house': 'America/New_York',
  nasa: 'America/New_York',
  'eu-commission': 'Europe/Brussels',
  'global-voices': 'UTC',
};
export const HOME_ZONE = 'Asia/Karachi';
export const zoneOfSource = (sourceId) => SOURCE_ZONES[sourceId] ?? HOME_ZONE;

// Date and time in a time zone, such as "2026-12-31 16:36".
export function timeIn(ms, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const part = (type) => parts.find((one) => one.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`;
}
// The day as YYYY-MM-DD, so two days can be compared as text.
export const dayIn = (ms, timeZone = HOME_ZONE) => timeIn(ms, timeZone).slice(0, 10);

const ONE_DAY_MS = 86400000;
export const addDays = (day, count) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * ONE_DAY_MS).toISOString().slice(0, 10);
const weekdayOf = (day) => WEEKDAY_NAMES[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7][0];

// A date as YYYY-MM-DD. Without a year it is the one nearest to `near`. Null for "31 June".
export function isoDay({ day, month, year }, near) {
  const make = (y) => {
    const iso = new Date(Date.UTC(y, month - 1, day)).toISOString().slice(0, 10);
    return Number(iso.slice(8)) === day ? iso : null;
  };
  if (!Number.isNaN(year)) return make(year);
  const own = Number(near.slice(0, 4));
  const distance = (iso) => Math.abs(Date.parse(iso) - Date.parse(near));
  return (
    [own - 1, own, own + 1]
      .map(make)
      .filter(Boolean)
      .sort((a, b) => distance(a) - distance(b))[0] ?? null
  );
}

const TODAY = /\b(?:today|tonight|this (?:morning|afternoon|evening))\b|(?<!\p{L})آج(?!\p{L})/iu;
const YESTERDAY = /\b(?:yesterday|last night)\b|گ[زذ]شتہ (?:روز|رات)/i;
const TOMORROW = /\btomorrow\b/i;

// The days that the reports give: a date, or a weekday or "today" that is counted from the time of
// the report at its source. The publication day alone is not the day of the event.
export function daysInReports(articles, { onlyDates = false } = {}) {
  const days = new Set();
  const weekdays = new Set();
  for (const { title, text, language, published_ms, time_zone } of articles) {
    if (!published_ms) continue;
    const whole = `${title}\n${text}`;
    const published = dayIn(published_ms, time_zone);
    replaceDates(whole, (part, date) => {
      const day = isoDay(date, published);
      if (day) days.add(day);
      return part;
    });
    if (onlyDates) continue;
    if (TODAY.test(whole)) days.add(published);
    if (YESTERDAY.test(whole)) days.add(addDays(published, -1));
    if (TOMORROW.test(whole)) days.add(addDays(published, 1));
    const named = datesIn(whole, language);
    for (let back = 0; back < 7; back += 1) {
      const past = addDays(published, -back);
      if (!named.has(weekdayOf(past))) continue;
      weekdays.add(weekdayOf(past));
      days.add(past);
      days.add(addDays(past, 7));
    }
  }
  for (const day of days) weekdays.add(weekdayOf(day));
  return { days, weekdays };
}

const isGiven = (date, { days }) =>
  [...days].some(
    (day) =>
      Number(day.slice(8)) === date.day &&
      Number(day.slice(5, 7)) === date.month &&
      (Number.isNaN(date.year) || Number(day.slice(0, 4)) === date.year),
  );

// A date that no report gives, such as "January 1". Null when there is none.
export function unknownDate(text, given) {
  let found = null;
  replaceDates(text, (part, date) => {
    if (!isGiven(date, given)) found ??= part.trim();
    return part;
  });
  return found;
}

// The text without the dates and years that the reports give, so only other numbers are left.
export const withoutGivenDates = (text, given) =>
  replaceDates(text, (part, date) => (isGiven(date, given) ? ' ; ' : part)).replace(
    YEAR_ALONE,
    (part, year) =>
      [...given.days].some((day) => day.startsWith(year)) || given.years?.has(Number(year))
        ? ' ; '
        : part,
  );

// "⟦3⟧" stands for an uncertain day while a text is cleaned.
const DAY_MARK = '⟦\\d+⟧';
const WEEKDAY_EN = WEEKDAY_NAMES.map(([english]) => english).join('|');
const ON_DAY_EN = new RegExp(
  `(,?)\\s*\\b(?:(?:late|early) )?on (?:${DAY_MARK}(?:,? ${DAY_MARK})?)(?: (?:morning|afternoon|evening|night))?(,?)` +
    `(?!\\s*(?:(?:–|-)\\s*\\d|(?:and|or|to|through|until|–|-)\\s+(?:⟦|\\d{1,2}\\s+(?:${MONTH_PATTERN})|(?:${MONTH_PATTERN})\\s+\\d)))`,
  'giu',
);
const AFTER_WEEKDAY_EN = new RegExp(`\\b(${WEEKDAY_EN}),? ${DAY_MARK}(?:,(?=\\s*[,.;]))?`, 'giu');
const ON_DAY_UR = new RegExp(
  `(?:(?:بروز|بہ روز)\\s+)?${DAY_MARK}(?:[،,]?\\s*${DAY_MARK})?\\s*(?:کو|کے روز|کے دن|کی (?:صبح|شام|رات|دوپہر))(?!\\p{L})[،,]?\\s*`,
  'gu',
);
const AFTER_WEEKDAY_UR = new RegExp(
  `(?<!\\p{L})(${WEEKDAY_NAMES.map(([, urdu]) => urdu).join('|')})[،,]?\\s*${DAY_MARK}(?=\\s*(?:کو|کے روز|کے دن))`,
  'gu',
);

// Leaves out a day that no report gives, when the sentence stays correct without it: "On 1 January
// 2027, X signed the order" becomes "X signed the order". Any other use, such as "until 1 January",
// stays, and the number check decides.
export function withoutUncertainDays(text, language, given) {
  const parts = [];
  const mark = (part) => {
    // The full stop after "31 December." belongs to the sentence, and that of "31 Dec." does not.
    const stop = /\p{L}{4,}\.$/u.test(part) ? '.' : '';
    return `⟦${parts.push(part.slice(0, part.length - stop.length)) - 1}⟧${stop}`;
  };
  const isEnglish = language === 'english';
  let marked = replaceDates(text, (part, date) => (isGiven(date, given) ? part : mark(part)));
  for (const [english, urdu] of WEEKDAY_NAMES) {
    if (given.weekdays.has(english)) continue;
    const pattern = isEnglish
      ? new RegExp(`\\b${english}\\b(?!['’]s)`, 'giu')
      : new RegExp(
          `(?<!\\p{L})${urdu}(?=[،,]?\\s*⟦)|(?<=(?:بروز|بہ روز)\\s+)${urdu}(?!\\p{L})|(?<!\\p{L})${urdu}(?=${URDU_DAY_END}(?:\\s|$|[۔،]))`,
          'gu',
        );
    marked = marked.replace(pattern, mark);
  }
  if (parts.length === 0) return text;
  const shorter = isEnglish
    ? marked
        .replace(AFTER_WEEKDAY_EN, '$1')
        .replace(ON_DAY_EN, (part, lead, trail, offset, all) => {
          const before = all.slice(0, offset).trimEnd();
          if (before === '' || /[.!?:]["”’)]?$/.test(before)) return ' ⟦start⟧';
          return lead && trail ? ',' : '';
        })
    : marked.replace(AFTER_WEEKDAY_UR, '$1').replace(ON_DAY_UR, '');
  return shorter
    .replace(/⟦start⟧\s*(\p{L})/gu, (part, letter) => letter.toUpperCase())
    .replace(/⟦start⟧/g, '')
    .replace(/⟦(\d+)⟧/g, (part, index) => parts[index])
    .replace(/ {2,}/g, ' ')
    .trim();
}
