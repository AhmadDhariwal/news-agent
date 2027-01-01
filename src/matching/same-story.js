// Finds finished stories about one event, and stories about one subject, in code only. Gemini joins
// stories by their titles
// before they are written. Here the finished texts are compared, in all sections and also between
// English and Urdu.
import { numbersIn, sentencesOf } from '../text/check-text.js';
import { allCountries } from '../places/countries.js';
import { isOtherOperation } from '../places/operation-place.js';
import { kashmirNameIn } from '../places/pakistan.js';
import { extractDirections } from './dedupe.js';
import { conceptsOf, createMatcher, isKnownConcept, sharesName } from './match.js';
import { normalizeTitle } from '../text/normalize.js';

const EVERY_COUNTRY = new Set(allCountries().map(({ id }) => id));
// The United States and Pakistan are in too many stories to show a subject.
const isTellingPlace = (word) =>
  (EVERY_COUNTRY.has(word) || word.startsWith('place:')) && word !== 'us' && word !== 'pakistan';
// These words are in stories about many things.
const WEAK_WORDS = new Set([
  ...conceptsOf(
    'killed injured president minister court police government official officials people said statement reported meeting called urged warned plan new year month week day time include make take give follow increase ' +
      'rise fall high low support work use million billion percent rs authority department case country national international world city province security service public group company market lead state force announce launch start end begin continue ' +
      'following according citing decision issue situation action measures number total general federal provincial local social media current former chief leader members party foreign against including',
  ),
  // "Several" and "many".
  'متعدد',
  'کئی',
  'سال',
  'kill',
  'injure',
  'president',
  'minister',
  'court',
]);
// What happens to one person after an arrest is one event: arrest, remand, trial.
const JUSTICE =
  /\b(?:arrest\w*|remand\w*|custody|detain\w*|charged|bail|jailed|sentenced|in court|trial)\b|گرفتار|ریمانڈ|حراست|تحویل|ضمانت|عدالت میں پیش|فرد جرم|قید|سزا/i;

const sharedOf = (a, b) => [...a].filter((item) => b.has(item));
const wordsOf = (text) => ` ${normalizeTitle(text)} `;

// "Oil prices up 5%": what a market did because of an event is another story than the event.
const MARKET_TITLE =
  /\b(?:oil|crude|brent|gold|stocks|stock markets?|shares|bitcoin|psx|kse|wall street)\b.*\b(?:prices?|ris(?:es?|ing)|up|down|falls?|fell|surges?|jumps?|drops?|slips?|slides?|gains?|climbs?|rall(?:y|ies)|%|per ?cent)|(?:تیل|سونے|سونا|حصص|اسٹاک).*(?:قیمت|اضافہ|کمی|تیزی|مندی|مہنگ|سست)/i;
const isOnlyOneMarket = (left, right) => {
  const [a, b] = [left, right].map((text) => MARKET_TITLE.test(text.split('\n')[0]));
  return a !== b;
};

// True when two reports clearly tell two events: operations in different places, or an event and
// what the markets did because of it.
export const isClearlyApart = (left, right) =>
  isOtherOperation(left, right) || isOnlyOneMarket(left, right);

// Checks an answer of Gemini that two texts (each a title, better with its summary) report one
// event. Without this, a story can grow from a peace call by a footballer to a war and then to an
// old spy case. A country alone proves nothing. Between two languages only words with a known
// meaning can be compared.
export function mayBeSameEvent(left, right) {
  if (isClearlyApart(left, right)) return false;
  const [a, b] = [conceptsOf(left), conceptsOf(right)];
  const isTelling = (word) => !WEAK_WORDS.has(word) && !EVERY_COUNTRY.has(word);
  const both = sharedOf(a, b);
  const telling = both.filter(isTelling);
  const isUrdu = (text) => /\p{Script=Arabic}{3}/u.test(text);
  const leftIsUrdu = isUrdu(left);
  if (leftIsUrdu === isUrdu(right)) {
    return telling.length >= 2 || (telling.length === 1 && both.length >= 2);
  }
  if (telling.length > 0) return true;
  let englishText = left;
  let urduText = right;
  if (leftIsUrdu) {
    englishText = right;
    urduText = left;
  }
  if (sharesName(englishText, urduText)) return true;
  const known = (words) =>
    [...words].filter((word) => isTelling(word) && isKnownConcept(word)).length;
  const places = (words) => [...words].filter((word) => EVERY_COUNTRY.has(word)).length;
  // Both name their event in known words, and the words differ. Or one is clearly about something
  // that the other one does not have.
  if (both.length > 0) return known(a) === 0 || known(b) === 0;
  return known(a) + places(a) < 2 && known(b) + places(b) < 2;
}

function printStory(story, language) {
  let content = story.content_ur;
  if (language === 'en') content = story.content_en;
  if (!content?.headline) return null;
  const text = `${content.headline}. ${content.what_happened ?? ''}`;
  const isUseful = (number) => number > 2 && !(number >= 1900 && number <= 2100);
  return {
    language,
    text,
    report: `${content.headline}\n${content.what_happened ?? ''}`,
    plain: wordsOf(text),
    head: conceptsOf(content.headline),
    short: conceptsOf(text),
    numbers: new Set(numbersIn(text).filter(isUseful)),
    headNumbers: new Set(numbersIn(content.headline).filter(isUseful)),
    directions: new Set(
      extractDirections(content.headline).filter((tag) => tag === 'up' || tag === 'down'),
    ),
    // Full names of people, places and organisations, as Gemini gave them for this story.
    names: (content.names ?? []).map(normalizeTitle).filter((name) => name.includes(' ')),
    isJustice: JUSTICE.test(
      `${content.headline} ${sentencesOf(content.what_happened ?? '')[0] ?? ''}`,
    ),
  };
}

// Compares the stories of one email; a word that is rare in this email counts more.
// contentOf returns the object holding content_en and content_ur for a story.
export function createStoryComparer(stories, contentOf = (story) => story) {
  const contents = stories.map(contentOf);
  const prints = new Map(
    stories.map((story, index) => [
      story,
      { en: printStory(contents[index], 'en'), ur: printStory(contents[index], 'ur') },
    ]),
  );
  const counts = { en: new Map(), ur: new Map() };
  for (const print of prints.values()) {
    for (const language of ['en', 'ur'])
      for (const word of print[language]?.short ?? [])
        counts[language].set(word, (counts[language].get(word) ?? 0) + 1);
  }
  const { across } = createMatcher(
    contents
      .flatMap((story) => [story.content_en?.headline, story.content_ur?.headline])
      .filter(Boolean),
  );
  const weigh = (language, words) => {
    let sum = 0;
    for (const word of words) {
      let factor = 1;
      if (WEAK_WORDS.has(word)) factor = 0.3;
      const rarity = Math.log(1 + (stories.length + 1) / (counts[language].get(word) ?? 1));
      sum += factor * rarity;
    }
    return sum;
  };
  // The part of the shorter text that is also in the other one.
  const cover = (language, a, b) =>
    weigh(language, sharedOf(a, b)) /
    Math.max(1e-9, Math.min(weigh(language, a), weigh(language, b)));
  const isRareName = (language, name) =>
    [...prints.values()].filter((print) => print[language]?.plain.includes(` ${name} `)).length <=
    Math.max(3, stories.length * 0.1);

  const compareOnce = (left, right) => {
    const [a, b] = [prints.get(left), prints.get(right)];
    const pairs = [
      [a?.en, b?.en],
      [a?.ur, b?.ur],
    ].filter(([x, y]) => x && y);
    if (pairs.length === 0) return null;
    // Both languages say the same, so the clearer one decides.
    return pairs
      .map(([x, y]) => ({
        head: cover(x.language, x.head, y.head),
        short: cover(x.language, x.short, y.short),
        headWords: sharedOf(x.head, y.head).filter((word) => !WEAK_WORDS.has(word)),
        words: sharedOf(x.short, y.short).filter((word) => !WEAK_WORDS.has(word)),
        numbers: sharedOf(x.numbers, y.numbers),
        people: [...new Set([...x.names, ...y.names])].filter(
          (name) =>
            x.plain.includes(` ${name} `) &&
            y.plain.includes(` ${name} `) &&
            isRareName(x.language, name),
        ),
        isJustice: x.isJustice && y.isJustice,
        isOpposite:
          x.directions.size > 0 &&
          y.directions.size > 0 &&
          sharedOf(x.directions, y.directions).length === 0,
        hasOtherNumber:
          x.headNumbers.size > 0 &&
          y.headNumbers.size > 0 &&
          sharedOf(x.headNumbers, y.headNumbers).length === 0,
      }))
      .sort((one, two) => two.head + two.short - one.head - one.short)[0];
  };

  const results = new Map();
  const compare = (left, right) => {
    const own = results.get(left) ?? new Map();
    results.set(left, own);
    if (!own.has(right)) own.set(right, compareOnce(left, right));
    return own.get(right) ?? null;
  };

  // One source says "India" and another one "Indian-occupied Kashmir" for the same place.
  const isKashmir = (story) => kashmirNameIn(story.country) !== null;
  // Two different known countries.
  const isElsewhere = (left, right) =>
    Boolean(
      left.country &&
      right.country &&
      left.country !== right.country &&
      left.category === 'world' &&
      right.category === 'world' &&
      !(isKashmir(left) || isKashmir(right)),
    );

  // True when two finished stories report the same event. When the evidence is weak, the answer
  // is no.
  const isSame = (left, right) => {
    const [one, other] = [prints.get(left), prints.get(right)].map(
      (print) => (print?.en ?? print?.ur)?.report ?? '',
    );
    if (isOtherOperation(one, other)) return false;
    const found = compare(left, right);
    if (!found) {
      const [a, b] = [prints.get(left), prints.get(right)];
      const [x, y] = [a?.en ?? a?.ur, b?.en ?? b?.ur];
      return Boolean(x && y && across(x.text, y.text));
    }
    if (found.isOpposite || (isElsewhere(left, right) && found.short < 0.6)) return false;
    // Another number in the headline can be a later count of the same event, but then nearly
    // everything else is equal.
    let more = 0;
    if (found.hasOtherNumber) more += 0.15;
    if (found.numbers.length > 0) more -= 0.05;
    if (found.people.length > 0 && found.isJustice && found.words.length >= 3) return true;
    if (found.people.length > 0 && found.short >= 0.42 + more && found.headWords.length >= 2)
      return true;
    return (
      (found.short >= 0.6 + more && found.head >= 0.3 && found.words.length >= 6) ||
      (found.short >= 0.42 + more && found.head >= 0.5 && found.words.length >= 4) ||
      (found.short >= 0.3 + more && found.head >= 0.75 && found.words.length >= 4)
    );
  };

  // True when two stories are about one larger subject, such as one war, one storm or the plans
  // of one person.
  const isSameSubject = (left, right) => {
    if (left.event_id && left.event_id === right.event_id) return true;
    const found = compare(left, right);
    if (!found) return isSame(left, right);
    const more = found.words.filter((word) => !EVERY_COUNTRY.has(word));
    // One country in both headlines, and something that happens there in both texts: "Cuba" and
    // "strike".
    let placeShortLimit = 0.3;
    if (found.headWords.length >= 2) placeShortLimit = 0.12;
    if (found.headWords.some(isTellingPlace) && more.length >= 1 && found.short >= placeShortLimit)
      return true;
    if (found.people.length > 0 && found.headWords.length >= 2 && found.short >= 0.15) return true;
    return (
      (found.short >= 0.35 && found.words.length >= 4) ||
      (found.short >= 0.2 && found.headWords.length >= 1 && found.words.length >= 5) ||
      (found.head >= 0.5 && found.headWords.length >= 2 && found.short >= 0.15)
    );
  };
  return { compare, isSame, isSameSubject };
}

// The reports about the main event of a story. The event with the most reports is the main one,
// and with equal numbers the newest one.
export function articlesOfMainEvent(articles) {
  const allowed = articles.filter((article) => article.ai_mode === 'full');
  if (allowed.length < 2) return articles;
  const contentOf = (article) => ({
    [`content_${article.language}`]: {
      headline: article.title,
      what_happened: article.snippet ?? '',
    },
  });
  const { isSame } = createStoryComparer(allowed, contentOf);
  const groups = allowed.map((article) =>
    allowed.filter((other) => other === article || isSame(article, other)),
  );
  const newest = (group) => Math.max(...group.map((article) => article.published_ms ?? 0));
  const [main] = groups.sort((a, b) => b.length - a.length || newest(b) - newest(a));
  return articles.filter((article) => article.ai_mode !== 'full' || main.includes(article));
}
