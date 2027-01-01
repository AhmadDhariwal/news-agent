// Compares the numbers of deaths in the reports of one story.
import { conceptsOf } from '../matching/match.js';
import { countriesIn } from '../places/countries.js';
import { isOtherOperation, operationPlacesIn } from '../places/operation-place.js';
import { numbersIn, sentencesOf } from '../text/check-text.js';
import { normalizeTitle } from '../text/normalize.js';
import { hasPlace, isPair } from './writing-facts.js';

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
export const deathCounts = (text) =>
  DEATH_COUNTS.flatMap((pattern) =>
    [...text.matchAll(pattern)].map((match) => Number(match[1].replace(/,/g, ''))),
  ).filter((number) => number > 1 && number < 1e6);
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
  const normal = ` ${normalizeTitle(title)} `;
  const isNamed = place
    .split(/[,،]/)
    .map((part) => normalizeTitle(part))
    .some((part) => part.length > 2 && normal.includes(` ${part} `));
  const common = [...other].filter((word) => own.has(word));
  return isNamed || common.length >= 2 ? 'same' : 'unknown';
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

// What is wrong with the deaths of a story: the headline or the answer has an older number than the
// newest official report. Returns the reason, or null.
export function oldDeaths(story, shorts, articles) {
  const official = newestOfficialDeaths(story, shorts, articles);
  if (!official) return null;
  const isKnown = (number) => official.numbers.includes(number);
  const heads = shorts.map(({ headline }) => deathCounts(headline)).filter(({ length }) => length);
  const older = heads.find((counts) => !counts.some(isKnown));
  const isOld = Number.isInteger(story.deaths) && !isKnown(story.deaths);
  if (!older && !isOld) return null;
  return {
    isInHeadline: Boolean(older),
    reason:
      `the newest official number of deaths is ${Math.max(...official.counts)} ` +
      `(${official.source}), not ${older ? older[0] : story.deaths}`,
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
    givesDeaths(story, shorts, articles, given.number)
  ) {
    return sentence(given.number, given.source.english.trim(), given.source.urdu.trim());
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
  return sentence(highest.number, highest.source, highest.source);
}

// "Reports differ" with a number of deaths that no report gives for this event, such as the total
// of two provinces.
export function hasOtherDeaths(story, shorts, articles) {
  const allowed = [
    story.deaths,
    ...shorts.flatMap(({ headline, what_happened }) => numbersIn(`${headline} ${what_happened}`)),
  ];
  return shorts
    .flatMap(({ conflicting_reports }) => deathCounts(conflicting_reports ?? ''))
    .some((number) => !allowed.includes(number) && !givesDeaths(story, shorts, articles, number));
}
