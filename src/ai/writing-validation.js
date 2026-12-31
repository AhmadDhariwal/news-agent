// Validates written stories from Gemini against rules, lengths, and source facts.
import { conceptsOf } from '../matching/match.js';
import {
  MIXED_EVENTS,
  cleanScript,
  countLongQuotes,
  fitBoth,
  inventedNumbers,
  longestCopiedRun,
  numbersDoNotFit,
  numbersIn,
} from '../text/check-text.js';
import { normalizeTitle } from '../text/normalize.js';
import { parseList } from './allowed.js';
import {
  contradiction,
  DEATHS,
  differentPeople,
  hasPlace,
  hidesClaim,
  higherDeaths,
  IN_THE_WORLD,
  isOtherReport,
  isPair,
  missingFact,
  newestOfficialDeaths,
  overstatedHeadline,
  secondEvent,
  spaceInCountry,
  unequalFact,
  unexplainedInWhy,
  withoutEmptySentences,
  withoutPublishedDates,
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

// True when why_it_matters only repeats words already stated in the headline or what_happened.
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

// Each story request carries source_text and articles only for comparison (never saved),
// plus needs_attribution when only government or state-controlled sources report the story.

const isUrduText = (text) =>
  (text.match(/\p{Script=Arabic}/gu) ?? []).length >
  (text.match(/\p{Script=Latin}/gu) ?? []).length;

// Refuses a number that is neither in the source nor the publication date of a report.
function checkNumbers(text, { numbers, published }) {
  const invented = inventedNumbers(withoutPublishedDates(text, published), numbers);
  if (invented.length > 0) {
    throw new Error(`has a number that is not in the source: ${invented.slice(0, 3).join(', ')}`);
  }
}

function checkContent(content, language, known, isLastTry) {
  const clean = {};
  for (const field of TEXT_FIELDS) {
    const isRequired = REQUIRED_TEXT.includes(field);
    try {
      let raw = '';
      if (typeof content?.[field] === 'string') raw = content[field].trim();
      let text = '';
      if (!NOTHING.test(raw)) text = cleanScript(raw, language, isLastTry);
      if (!text && isRequired) throw new Error('is missing');
      if (text.length > MAX_LENGTH[field]) throw new Error('is too long');
      if (text && isUrduText(text) !== (language === 'urdu')) {
        throw new Error('is in the wrong language');
      }
      checkNumbers(text, known);
      clean[field] = text || null;
    } catch (error) {
      // The story is complete without the optional parts, so a faulty one is only left out.
      if (isRequired) throw new Error(`${language} ${field} ${error.message}`);
      clean[field] = null;
    }
  }
  if (
    clean.why_it_matters &&
    isRedundantWhyItMatters(clean.why_it_matters, clean.headline, clean.what_happened)
  ) {
    clean.why_it_matters = null;
  }
  return clean;
}

const wordCount = (paragraphs) => {
  const words = paragraphs.join(' ').split(/\s+/);
  return words.filter(Boolean).length;
};

function checkReading(story, request, known, isLastTry) {
  const [english, urdu] = ['english', 'urdu'].map((language) => {
    let paragraphs = [];
    if (Array.isArray(story[language]?.reading)) paragraphs = story[language].reading;
    const clean = paragraphs
      .filter((part) => typeof part === 'string')
      .map((part) => cleanScript(part.trim(), language, isLastTry))
      .filter(Boolean);
    const text = clean.join('\n');
    if (!text) throw new Error(`${language} reading version is missing`);
    if (isUrduText(text) !== (language === 'urdu')) {
      throw new Error(`${language} reading version is in the wrong language`);
    }
    try {
      checkNumbers(text, known);
    } catch (error) {
      throw new Error(`${language} reading version ${error.message}`);
    }
    if (countLongQuotes(text) > 1) {
      throw new Error(`${language} reading version has more than one quotation`);
    }
    return clean;
  });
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
  if (wordCount(english) > request.reading_max_words * 1.3) {
    throw new Error('reading version is longer than the source allows');
  }
  if (longestCopiedRun(english.join(' '), request.source_text) >= 20) {
    throw new Error('reading version copies the source');
  }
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

// Returns the end of a "YYYY-MM-DD" day or "YYYY-MM" month in UTC ms, or null.
function dateMs(value) {
  const match = /^(20\d\d)-(\d\d)(?:-(\d\d))?$/.exec(String(value ?? '').trim()) ?? [];
  const [, year, month, day] = match;
  if (!year) return null;
  if (day) return Date.UTC(Number(year), Number(month) - 1, Number(day) + 1);
  return Date.UTC(Number(year), Number(month), 1);
}

// Old news in a new article: "weak" when nothing is new, and an error when the headline tells the
// old event again. After the last try it becomes weak too, so an old headline stays out of email.
function checkAge(story, headline, publishedMs, oldDays, isLastTry) {
  const happened = dateMs(story.event_date);
  if (happened === null || !publishedMs || publishedMs - happened <= oldDays * OLD_NEWS_DAY_MS) {
    return { isWeak: false };
  }
  let newFact = '';
  if (typeof story.new_fact === 'string' && !NOTHING.test(story.new_fact.trim())) {
    newFact = story.new_fact;
  }
  let oldEvent = '';
  if (typeof story.old_event === 'string') oldEvent = story.old_event;
  const old = conceptsOf(oldEvent);
  const fresh = [...conceptsOf(newFact)].filter((word) => !old.has(word));
  const oldNumbers = numbersIn(oldEvent);
  const freshNumbers = numbersIn(newFact).filter((number) => !oldNumbers.includes(number));
  if (fresh.length === 0 && freshNumbers.length === 0) return { isWeak: true };
  // The news can be a number, such as a debt of 1.7 trillion rupees.
  const headlineNumbers = numbersIn(headline);
  if (freshNumbers.some((number) => headlineNumbers.includes(number))) return { isWeak: false };
  const inHeadline = conceptsOf(headline);
  const needed = Math.min(2, Math.max(1, fresh.length));
  if (fresh.filter((word) => inHeadline.has(word)).length >= needed) return { isWeak: false };
  if (!isLastTry) {
    throw new Error('the main event is old, and the headline does not give the new fact');
  }
  return { isWeak: true };
}

// Checks written stories one by one so a fault in one does not stop the others.
// On the last try a faulty reading version is left out because the short version is still good.
// mayWait: a story not in this email is not saved with a fault.
// weak: story_ref IDs of old news without anything new (or picture-only items).
export function validateWriting(
  text,
  requests,
  { isLastTry = false, mayWait = false, oldDays = 7 } = {},
) {
  const answers = new Map(parseList(text, 'stories').map((story) => [story?.story_ref, story]));
  const refused = [];
  const weak = [];
  const stories = requests.flatMap((request) => {
    const story = answers.get(request.story_ref);
    try {
      if (!story) throw new Error('missing from the answer');
      const published = [
        ...(request.articles ?? []).map((article) => article.published_ms),
        request.published_ms,
      ].filter((ms) => ms > 0);
      const known = { numbers: numbersIn(request.source_text), published };
      const english = checkContent(story.english, 'english', known, isLastTry);
      const urdu = checkContent(story.urdu, 'urdu', known, isLastTry);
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
      if (Math.max(short.english.length, short.urdu.length) > request.short_max * 1.1) {
        throw new Error('short version is too long');
      }
      if (request.needs_attribution && !ATTRIBUTION.test(`${english.headline} ${short.english}`)) {
        throw new Error('does not say whose claim it is');
      }
      let reading = { english: null, urdu: null };
      const shorts = [
        { ...english, what_happened: short.english },
        { ...urdu, what_happened: short.urdu },
      ];
      const misfit = numbersDoNotFit(shorts[0]);
      if (misfit) throw new Error(misfit);
      // Also refused in the last try: a claim must never look like a fact. Then one place is
      // enough, the headline or any sentence, but in both languages.
      if (hidesClaim(story, ...shorts, { isAnywhereEnough: isLastTry && !mayWait })) {
        throw new Error(
          `the headline and the first sentence must say in both languages whose claim it is: ${story.claim_by.english}`,
        );
      }
      // Also refused in the last try: a story with two events is confusing, and it can be the
      // first one of the email.
      const strange = secondEvent(story, ...shorts, request.articles);
      if (strange) {
        throw new Error(
          `${MIXED_EVENTS}. Write only about the main event of the headline, ` +
            `and leave this out: ${strange.slice(0, 100)}`,
        );
      }
      // Also refused in the last try: English and Urdu must never name different people.
      const otherPerson = differentPeople(story, ...shorts, request.source_text);
      if (otherPerson) throw new Error(otherPerson);
      if (
        shorts.some((content) => IN_THE_WORLD.test(`${content.headline} ${content.what_happened}`))
      ) {
        throw new Error('"Worldwide" is not a place: name a real place or none');
      }
      // The text is what the reader sees: the short and the reading version.
      const withReading = shorts.map((content, index) => {
        const raw = story[['english', 'urdu'][index]]?.reading;
        let reading = [];
        if (Array.isArray(raw)) reading = raw.filter((part) => typeof part === 'string');
        return { ...content, reading };
      });
      // Also refused in the last try when the headline is clearly wrong. A softer case (such as
      // "temporarily" without being back) is asked again on the first try, and becomes a note on
      // the last try.
      const clearOverstated = overstatedHeadline(...shorts, { onlyClear: true });
      if (clearOverstated) throw new Error(clearOverstated);
      const softOverstated = overstatedHeadline(
        ...withReading.map((content) => ({
          headline: content.headline,
          what_happened: [content.what_happened, ...content.reading].join(' '),
        })),
      );
      // "Why it matters" and "Reports differ" are not needed, so a faulty one is left out in both
      // languages together.
      const whySection = SECTIONS.includes(story.section)
        ? story.section
        : (request.category ?? null);
      let whyPlace = '';
      if (hasPlace(story)) whyPlace = `${story.place.english}, ${story.place.urdu}`;
      const whyContext = { section: whySection, place: whyPlace, source: request.source_text };
      if (
        withReading.some((content) => unexplainedInWhy(content, whyContext) !== null) ||
        Boolean(shorts[0].why_it_matters) !== Boolean(shorts[1].why_it_matters)
      ) {
        shorts.forEach((content) => {
          content.why_it_matters = null;
        });
      }
      if (
        shorts.some((content, index) =>
          isOtherReport(content.conflicting_reports, content, ['english', 'urdu'][index]),
        )
      ) {
        shorts.forEach((content) => {
          content.conflicting_reports = null;
        });
      }
      const official = newestOfficialDeaths(request.articles);
      const isOldNumber =
        Number.isInteger(story.deaths) && official && !official.counts.includes(story.deaths);
      if (isOldNumber && !isLastTry) {
        throw new Error(
          `the newest official number of deaths is ${Math.max(...official.counts)} ` +
            `(${official.source}), not ${story.deaths}`,
        );
      }
      const higher = higherDeaths(story, request);
      if (higher) {
        const saysIt =
          shorts.every((content) =>
            numbersIn(content.conflicting_reports ?? '').includes(higher.number),
          ) || shorts.every((content) => numbersIn(content.what_happened).includes(higher.number));
        if (!saysIt) {
          [shorts[0].conflicting_reports, shorts[1].conflicting_reports] = [
            higher.english,
            higher.urdu,
          ];
        }
      }
      // A number of deaths from another report says nothing in a story about a court case.
      if (
        DEATHS.test(shorts[0].conflicting_reports ?? '') &&
        !DEATHS.test(`${shorts[0].headline} ${shorts[0].what_happened}`)
      ) {
        shorts.forEach((content) => {
          content.conflicting_reports = null;
        });
      }
      // In the first try both languages need the same places, names, numbers and dates. In the last
      // try only a contradiction or a fact that is not in the source is refused, and the story
      // keeps the original text of one report. A fact that one language leaves out is a note.
      const wrong = contradiction(story, ...shorts, request.source_text, published);
      if (wrong && isLastTry) throw new Error(wrong);
      const notes = [
        spaceInCountry(...shorts),
        missingFact(story, ...shorts, request.source_text),
        softOverstated,
        unequalFact(story, ...shorts) ?? wrong,
      ].filter(Boolean);
      let note = notes.join('; ') || null;
      if (note && (!isLastTry || mayWait)) throw new Error(note);
      try {
        reading = checkReading(story, request, known, isLastTry);
      } catch (error) {
        if (!isLastTry) throw error;
        const readingNote = `saved without reading version: ${error.message}`;
        if (note) note = `${note}; ${readingNote}`;
        else note = readingNote;
      }
      let changed = '';
      if (typeof story.what_changed === 'string' && !NOTHING.test(story.what_changed.trim())) {
        changed = story.what_changed.trim().slice(0, 300);
      }
      // Saved with the text, for the last check of the section and to find the same story again.
      let rawNames = [];
      if (Array.isArray(story.names)) rawNames = story.names;
      const names = rawNames.filter(isPair).slice(0, 12);
      const facts = (language) => {
        let place = null;
        if (hasPlace(story)) place = story.place[language].trim().slice(0, 80);
        return {
          place,
          names: names.map((pair) => pair[language].trim().slice(0, 80)),
        };
      };
      let category = null;
      if (SECTIONS.includes(story.section)) category = story.section;
      let whatChanged = null;
      if (request.has_previous && changed) {
        const invented = inventedNumbers(withoutPublishedDates(changed, published), known.numbers);
        if (invented.length === 0) whatChanged = changed;
      }
      let kind = 'event';
      if (story.kind === 'reaction') kind = 'reaction';
      return [
        {
          story_ref: request.story_ref,
          category,
          what_changed: whatChanged,
          english: {
            ...shorts[0],
            reading: reading.english,
            kind,
            ...facts('english'),
          },
          urdu: { ...shorts[1], reading: reading.urdu, ...facts('urdu') },
          note,
        },
      ];
    } catch (error) {
      refused.push({ story_ref: request.story_ref, reason: error.message });
      return [];
    }
  });
  return { stories, refused, weak };
}
