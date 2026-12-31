// Validates written stories from Gemini against rules, lengths, and source facts.
import { conceptsOf } from '../matching/match.js';
import {
  cleanScript,
  countLongQuotes,
  fitBoth,
  inventedNumbers,
  longestCopiedRun,
  MIXED_EVENTS,
  numbersIn,
} from '../text/check-text.js';
import { normalizeTitle } from '../text/normalize.js';
import { parseList } from './allowed.js';
import {
  DEATHS,
  differentPeople,
  hasPlace,
  hidesClaim,
  higherDeaths,
  IN_THE_WORLD,
  isPair,
  missingFact,
  newestOfficialDeaths,
  secondEvent,
  spaceInCountry,
  unequalFact,
  withoutEmptySentences,
} from './writing-facts.js';
import {
  ATTRIBUTION,
  MAX_LENGTH,
  NOTHING,
  REQUIRED_TEXT,
  SECTIONS,
  TEXT_FIELDS,
} from './writing-schema.js';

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

const OLD_NEWS_DAY_MS = 86400000;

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
  if (happened === null || !publishedMs || publishedMs - happened <= oldDays * OLD_NEWS_DAY_MS)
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
