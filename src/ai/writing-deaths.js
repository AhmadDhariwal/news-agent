// Compares the numbers of deaths in the reports of one story.
import { conceptsOf } from '../matching/match.js';
import { countriesIn } from '../places/countries.js';
import { isOtherOperation, operationPlacesIn } from '../places/operation-place.js';
import { toAsciiDigits } from '../matching/dedupe.js';
import { numbersIn, sentencesOf } from '../text/check-text.js';
import { withoutAgesAndDates } from '../text/death-numbers.js';
import { normalizeTitle } from '../text/normalize.js';
import { hasPlace, isPair } from './writing-facts.js';

const NUMBER = '\\d[\\d,]*';
// "Father and two children killed" gives only a part of the deaths, "including 2 children" too.
const NOT_A_PART =
  '(?<!\\b(?:father|mother|parents?|man|woman|couple|wife|husband|brother|sister|son|daughter|driver|officer|soldier|policeman)(?:,| and| &)\\s+)' +
  '(?<!\\bincluding\\s+)';
const NOT_A_PART_UR =
  '(?<!(?:باپ|والد|والدہ|ماں|بیوی|شوہر|خاتون|شخص|لڑکی|لڑکا|بچہ|بچی|اہلکار|ڈرائیور)(?:،| اور)\\s+)';
const DEATH_COUNTS = [
  new RegExp(
    `${NOT_A_PART}(?<![\\d,])(${NUMBER})(?:\\s+(?!(?:injured|wounded|hurt|missing|others? injured)\\b)[\\p{L}'’-]+){0,3}\\s+(?:(?:were|was|are|have been|had been|people)\\s+)?(?:killed|dead|died|deaths|fatalities|lost their lives)\\b`,
    'giu',
  ),
  new RegExp(
    `\\b(?:kill(?:s|ed|ing)?|death toll\\D{0,30}?|deaths of)\\s+(?:at least |more than |over |about |nearly |some )?(${NUMBER})(?![\\d,]*\\s*(?:%|percent|years?|kilomet|km|million dollars|(?:others? )?(?:injured|wounded|hurt)))`,
    'giu',
  ),
  new RegExp(
    `${NOT_A_PART_UR}(?<![\\d,])(${NUMBER})(?!\\s+\\S+\\s+(?:میں|سے|نے|پر|سمیت)\\s)\\s+(?:(?!زخمی|لاپتہ)[^\\s\\d۔]+\\s+){0,3}(?:ہلاک|جاں بحق|جاں\\s?بحق|شہید|اموات|ہلاکتیں)`,
    'gu',
  ),
];
// Number words from two to ten. "سال نو" is New Year, so "نو" needs people after it.
const SMALL_COUNTS = Object.fromEntries(
  'two:2 three:3 four:4 five:5 six:6 seven:7 eight:8 nine:9 ten:10 دو:2 تین:3 چار:4 پانچ:5 چھ:6 سات:7 آٹھ:8 نو:9 دس:10'
    .split(' ')
    .map((pair) => pair.split(':')),
);
const SMALL_COUNT_WORD = new RegExp(
  `(?<![\\p{L}\\p{M}])(?!نو(?! (?:افراد|لوگ|بچے|خواتین|اہلکار|فوجی|مزدور|مسافر|شہری|دہشت)))(?:${Object.keys(SMALL_COUNTS).join('|')})(?![\\p{L}\\p{M}])`,
  'giu',
);

// The numbers of deaths that a text gives, in digits or in words up to ten. An age, a date or a year
// is none.
export function deathCounts(text) {
  const inDigits = toAsciiDigits(text).replace(
    SMALL_COUNT_WORD,
    (word) => SMALL_COUNTS[word.toLowerCase()],
  );
  const clean = withoutAgesAndDates(inDigits);
  return DEATH_COUNTS.flatMap((pattern) =>
    [...clean.matchAll(pattern)].map((match) => Number(match[1].replace(/,/g, ''))),
  ).filter((number) => number > 1 && number < 1e6);
}
const OFFICIAL =
  /\b(?:officials?|police|government|ministry|minister|authorit(?:y|ies)|army|military|rescue|PDMA|NDMA|hospital|governor|spokes\w+|civil defen[cs]e)\b|حکام|پولیس|حکومت|وزارت|وزیر|انتظامیہ|فوج|ریسکیو|پی ڈی ایم اے|این ڈی ایم اے|اسپتال|ہسپتال|ترجمان/i;

const causes = (concepts) => [...concepts].filter((word) => word.startsWith('cause:'));
// The words of a text that show its event: not the deaths themselves and not the number.
const wordsOfEvent = (text) =>
  new Set([...conceptsOf(text)].filter((word) => !['kill', 'injure'].includes(word)));

// "other" when a title is about another place or another cause than the story, "same" when it names
// the place of the story or enough of its words, and "unknown" when it does not say.
function eventOfTitle(title, text, story, [english, urdu]) {
  const head = `${english.headline}\n${english.what_happened}`;
  const urduHead = `${urdu.headline}\n${urdu.what_happened}`;
  const report = `${title}\n${text}`;
  if (isOtherOperation(report, head) || isOtherOperation(report, urduHead)) return 'other';
  const own = wordsOfEvent(`${head}\n${urduHead}`);
  const other = wordsOfEvent(title);
  const [left, right] = [causes(own), causes(other)];
  if (left.length > 0 && right.length > 0 && !left.some((cause) => right.includes(cause)))
    return 'other';
  const place = hasPlace(story) ? `${story.place.english}, ${story.place.urdu}` : '';
  const ownPlace = `${place}\n${english.headline}\n${urdu.headline}`;
  const [countries, otherCountries] = [countriesIn(ownPlace), countriesIn(title)];
  if (
    countries.length > 0 &&
    otherCountries.length > 0 &&
    !countries.some((id) => otherCountries.includes(id))
  )
    return 'other';
  const provinces = operationPlacesIn(ownPlace).provinces;
  if ([...operationPlacesIn(title).provinces].some((one) => provinces.has(one))) return 'same';
  const isPlaceWord = (word) => word.startsWith('place:');
  const inPlace = new Set([...conceptsOf(ownPlace)].filter(isPlaceWord));
  const inTitle = [...other].filter(isPlaceWord);
  if (inTitle.some((word) => inPlace.has(word))) return 'same';
  if (inTitle.length > 0 && inPlace.size > 0) return 'other';
  if (countries.length === 0 && otherCountries.length > 0 && inPlace.size > 0) return 'unknown';
  const normal = ` ${normalizeTitle(title)} `;
  const isNamed = place
    .split(/[,،]/)
    .map((part) => normalizeTitle(part))
    .some((part) => part.length > 2 && normal.includes(` ${part} `));
  const common = [...other].filter((word) => own.has(word));
  if (isNamed || common.length >= 2) return 'same';
  return 'unknown';
}

// The newest report with an official number of deaths for this event. The number in its title
// counts. Only without one do its first sentences, because they also repeat older numbers.
export function newestOfficialDeaths(story, shorts, articles = []) {
  for (const { title, text, source } of [...articles].sort(
    (a, b) => b.published_ms - a.published_ms,
  )) {
    const start = [title, ...sentencesOf(text).slice(0, 4)];
    const inTitle = deathCounts(title);
    const counts = inTitle.length > 0 ? inTitle : start.flatMap(deathCounts);
    if (
      counts.length > 0 &&
      start.some((sentence) => OFFICIAL.test(sentence)) &&
      eventOfTitle(title, text, story, shorts) !== 'other'
    )
      return { counts, source, numbers: numbersIn(inTitle.length > 0 ? title : start.join('\n')) };
  }
  return null;
}

const deathSentence = (number, en, ur) => ({
  number,
  english: `${en} reports ${number} deaths.`,
  urdu: `${ur} کے مطابق ${number} افراد ہلاک ہوئے۔`,
});

// What is wrong with the deaths of a story: the headline or the answer has an older number than the
// newest official report. On the last try a near headline number (within 20%) given by a report
// about the same event and place is marked isNear so validation can keep it with Reports differ.
export function oldDeaths(story, shorts, articles) {
  const official = newestOfficialDeaths(story, shorts, articles);
  if (!official) return null;
  const isKnown = (number) => official.numbers.includes(number);
  const heads = shorts.map(({ headline }) => deathCounts(headline)).filter(({ length }) => length);
  const olderHeads = heads.filter((counts) => !counts.some(isKnown));
  const older = olderHeads[0];
  const isOld = Number.isInteger(story.deaths) && !isKnown(story.deaths);
  if (!older && !isOld) return null;
  const officialNumber = Math.max(...official.counts);
  const isNear =
    olderHeads.length > 0 &&
    olderHeads.every(
      (counts) =>
        counts.length === 1 &&
        Math.abs(counts[0] - officialNumber) <= officialNumber * 0.2 &&
        Boolean(givesDeaths(story, shorts, articles ?? [], counts[0])),
    );
  let shownNumber = story.deaths;
  if (older) shownNumber = older[0];
  return {
    isInHeadline: Boolean(older),
    isNear,
    official: {
      source: official.source,
      ...deathSentence(officialNumber, official.source, official.source),
    },
    reason:
      `the newest official number of deaths is ${officialNumber} ` +
      `(${official.source}), not ${shownNumber}`,
  };
}

// The reports that give a number as the deaths in this event: in a title with one number of deaths
// and about the same place. Anything else is not sure enough.
const givesDeaths = (story, shorts, articles, number) =>
  articles.find(({ title, text }) => {
    const counts = deathCounts(title);
    return (
      counts.length === 1 &&
      counts[0] === number &&
      eventOfTitle(title, text, story, shorts) === 'same'
    );
  });

// A short sentence when another report gives more deaths for the same event in the same place than
// the official number. Names and numbers are checked here. When in doubt there is no sentence.
export function higherDeaths(story, shorts, { articles = [] }) {
  if (!Number.isInteger(story.deaths) || story.deaths < 1) return null;
  // "23 militants and 18 soldiers killed": one number does not say who is counted.
  if (shorts.some(({ headline }) => deathCounts(headline).length > 1)) return null;
  const given = story.higher_deaths;
  if (
    Number.isInteger(given?.number) &&
    given.number > story.deaths &&
    isPair(given.source) &&
    givesDeaths(story, shorts, articles, given.number)
  ) {
    return deathSentence(given.number, given.source.english.trim(), given.source.urdu.trim());
  }
  const [highest] = articles
    .flatMap(({ title, source }) => deathCounts(title).map((number) => ({ number, source })))
    .filter(
      ({ number }) =>
        number > story.deaths &&
        number <= story.deaths * 5 &&
        givesDeaths(story, shorts, articles, number),
    )
    .sort((a, b) => b.number - a.number);
  if (!highest) return null;
  return deathSentence(highest.number, highest.source, highest.source);
}

const SAYS_NO_NUMBER =
  /\b(?:no|not|without)\b[^.]*\b(?:number|toll|figure|deaths|casualties)\b|(?:تعداد|ہلاکتوں)[^۔]*(?:نہیں|بغیر)/i;
const COMPARES = /\b(?:while|whereas|but|however|another|others?)\b|جبکہ|لیکن|تاہم|دوسر/i;

// "Reports differ" about the deaths without two different numbers for this event: a number that no
// report gives, such as the total of two provinces, or a report that gives no number.
export function hasOtherDeaths(story, shorts, articles) {
  const allowed = [
    story.deaths,
    ...shorts.flatMap(({ headline, what_happened }) => numbersIn(`${headline} ${what_happened}`)),
  ];
  const isOther = (number) => number > 1 && !allowed.includes(number);
  const isGiven = (number) => givesDeaths(story, shorts, articles, number);
  return shorts.some(({ conflicting_reports }) => {
    const text = conflicting_reports ?? '';
    const counts = deathCounts(text);
    if (counts.some((number) => isOther(number) && !isGiven(number))) return true;
    if (counts.length === 0) return SAYS_NO_NUMBER.test(text);
    // "Police report 5 deaths, while the hospital says 7": the second number needs a report too.
    const others = numbersIn(withoutAgesAndDates(toAsciiDigits(text))).filter(isOther);
    if (others.length > 0) return !others.some(isGiven);
    return SAYS_NO_NUMBER.test(text) || !COMPARES.test(text);
  });
}
