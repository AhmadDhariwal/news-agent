// What may be sent to Gemini, and what may be accepted from it.
import { cleanScript, countLongQuotes, fitBoth, inventedNumbers, longestCopiedRun, numbersIn, sentencesOf, unequalNumbers } from './check-text.js';
import { conceptsOf, placesOf } from './match.js';
import { normalizeTitle } from './normalize.js';
import { isPakistan, TOPICS, WORLD_REGIONS } from './regions.js';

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
          required: ['article_ids', 'existing_story_id', 'category', 'importance', 'status', 'country', 'world_region', 'topic'],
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

const TEXT_FIELDS = ['headline', 'what_happened', 'why_it_matters', 'background', 'conflicting_reports'];
const REQUIRED_TEXT = ['headline', 'what_happened'];
const MAX_LENGTH = { headline: 160, what_happened: 1200, why_it_matters: 300, background: 400, conflicting_reports: 400 };
const NOTHING = /^(?:null|none|nil|n\/a|no (?:new |major |significant )?(?:change|changes|update|updates)\b.*|کوئی نہیں|نہیں)\.?$/i;
const ATTRIBUTION = /\b(?:sa(?:id|ys?|ying)|according to|claim(?:s|ed)?|announce[sd]?|state[sd]|statement|report(?:s|ed)|accuse[sd]?|call(?:s|ed)|describe[sd]?|argue[sd]?|den(?:y|ies|ied)|blame[sd]?|told|warn(?:s|ed)|insist(?:s|ed)?)\b/i;

const URDU_ATTRIBUTION = /کے مطابق|کہنا|کہا|کہتے|دعو|الزام|بتایا|بیان|ٹھہرا/;

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'in', 'on', 'of', 'to', 'for', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'it', 'its', 'this', 'that', 'these', 'those', 'by', 'at', 'as', 'and', 'or', 'with', 'from', 'has',
  'have', 'had', 'will', 'would', 'could', 'should', 'can', 'may', 'about', 'into', 'over', 'after',
  'کی', 'کے', 'کا', 'کو', 'میں', 'نے', 'سے', 'پر', 'ہے', 'ہیں', 'تھا', 'تھی', 'تھے', 'اور', 'یہ',
  'وہ', 'اس', 'ان', 'کہ', 'بھی', 'ہو', 'ہوا', 'ہوئی', 'ہوئے', 'کر', 'کیا', 'گیا', 'گئی', 'گئے', 'گا', 'گی', 'گے',
]);

const languageSchema = {
  type: 'object',
  properties: Object.fromEntries(
    TEXT_FIELDS.map((field) => [field, { type: REQUIRED_TEXT.includes(field) ? 'string' : ['string', 'null'] }]),
  ),
  required: [...REQUIRED_TEXT, 'reading'],
};
/** @type {any} */ (languageSchema.properties).reading = { type: 'array', items: { type: 'string' } };

/** One name in both languages. */
const pairSchema = { type: 'object', properties: { english: { type: 'string' }, urdu: { type: 'string' } }, required: ['english', 'urdu'] };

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
          kind: { type: 'string', enum: ['event', 'reaction'] },
          reaction_to: { type: ['string', 'null'] },
          deaths: { type: ['integer', 'null'] },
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
        required: ['story_ref', 'what_changed', 'kind', 'reaction_to', 'deaths', 'claim_by', 'claim_about', 'place', 'names', 'event_date', 'old_event', 'new_fact', 'english', 'urdu'],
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
 * Checks the sorting answer. Only known IDs pass, and each article is used once. One wrong entry does not spoil the
 * others: its articles are returned as missing, so they can be asked again.
 * @param {string} text
 * @param {{ articleIds: number[], storyIds: number[], categories: string[] }} known
 * @returns {{ stories: any[], missing: number[] }}
 */
export function validateTriage(text, { articleIds, storyIds, categories }) {
  const open = new Set(articleIds);
  const stories = parseList(text, 'stories').flatMap((story) => {
    if (!Array.isArray(story?.article_ids) || !categories.includes(story.category)) return [];
    if (!Number.isInteger(story.importance) || story.importance < 1 || story.importance > 10) return [];
    if (!['new', 'development', 'repeat'].includes(story.status)) return [];
    const isKnownStory = storyIds.includes(story.existing_story_id);
    // A repeat of an unknown story cannot be saved. The articles are asked again.
    if (story.status !== 'new' && !isKnownStory) return [];
    const ids = story.article_ids.filter((/** @type {number} */ id) => open.delete(id));
    if (ids.length === 0) return [];
    const named = typeof story.country === 'string' ? story.country.replace(/[^\p{L}\p{M} .'’()-]/gu, '').trim().slice(0, 40) : '';
    // News about Pakistan and another country is Pakistan news.
    const country = isPakistan(named) ? 'Pakistan' : named;
    const region = WORLD_REGIONS.some(({ id }) => id === story.world_region) ? story.world_region : 'other';
    // News that Pakistani media report from abroad is World news, also when the model says "pakistan".
    const isAbroad = Boolean(country) && country !== 'Pakistan' && (country !== 'International' || region !== 'south-asia');
    return [{
      article_ids: ids,
      existing_story_id: story.status === 'new' ? null : story.existing_story_id,
      category: story.category === 'pakistan' && isAbroad && categories.includes('world') ? 'world'
        : story.category === 'world' && country === 'Pakistan' && categories.includes('pakistan') ? 'pakistan' : story.category,
      importance: story.importance,
      status: story.status,
      country: country || null,
      world_region: region,
      topic: TOPICS.includes(story.topic) ? story.topic : 'other',
    }];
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
    const ids = group.story_ids.filter((/** @type {number} */ id) => open[group.relation].delete(id));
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
 * @property {boolean} has_previous An earlier version was already sent to the reader.
 * @property {number} [published_ms] The newest article of the story.
 * @property {boolean} needs_attribution Only government or state-controlled sources report it.
 */

const isUrduText = (/** @type {string} */ text) => (text.match(/\p{Script=Arabic}/gu) ?? []).length > (text.match(/\p{Script=Latin}/gu) ?? []).length;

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
      if (text.length > MAX_LENGTH[/** @type {keyof typeof MAX_LENGTH} */ (field)]) throw new Error('is too long');
      if (text && isUrduText(text) !== (language === 'urdu')) throw new Error('is in the wrong language');
      if (inventedNumbers(text, knownNumbers).length > 0) throw new Error('has a number that is not in the source');
      clean[field] = text || null;
    } catch (error) {
      // The story is complete without the optional parts, so a faulty one is only left out.
      if (isRequired) throw new Error(`${language} ${field} ${/** @type {Error} */ (error).message}`);
      clean[field] = null;
    }
  }
  if (clean.why_it_matters && isRedundantWhyItMatters(clean.why_it_matters, clean.headline, clean.what_happened)) clean.why_it_matters = null;
  return clean;
}

const wordCount = (/** @type {string[]} */ paragraphs) => paragraphs.join(' ').split(/\s+/).filter(Boolean).length;

/** @param {any} story @param {StoryRequest} request @param {number[]} knownNumbers @param {boolean} isLastTry */
function checkReading(story, request, knownNumbers, isLastTry) {
  const [english, urdu] = /** @type {Array<'english' | 'urdu'>} */ (['english', 'urdu']).map((language) => {
    const paragraphs = Array.isArray(story[language]?.reading) ? story[language].reading : [];
    const clean = paragraphs.filter((/** @type {any} */ part) => typeof part === 'string').map((/** @type {string} */ part) => cleanScript(part.trim(), language, isLastTry)).filter(Boolean);
    const text = clean.join('\n');
    if (!text) throw new Error(`${language} reading version is missing`);
    if (isUrduText(text) !== (language === 'urdu')) throw new Error(`${language} reading version is in the wrong language`);
    if (inventedNumbers(text, knownNumbers).length > 0) throw new Error(`${language} reading version has a number that is not in the source`);
    if (countLongQuotes(text) > 1) throw new Error(`${language} reading version has more than one quotation`);
    return clean;
  });
  // Both languages lose their last paragraphs together, so they keep the same meaning.
  while ((wordCount(english) > request.reading_max_words * 1.15 || wordCount(urdu) > request.reading_max_words * 1.4) && english.length > 1 && english.length === urdu.length) {
    english.pop();
    urdu.pop();
  }
  if (wordCount(english) > request.reading_max_words * 1.3) throw new Error('reading version is longer than the source allows');
  if (longestCopiedRun(english.join(' '), request.source_text) >= 20) throw new Error('reading version copies the source');
  return { english, urdu };
}

const DEATHS = /\b(?:kill(?:s|ed|ing)?|dead|die[sd]?|deaths?|casualties|fatalities)\b/i;
const COUNTED_DEATHS = /\b(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?)\b(?:\W+\w+){0,4}\W+(?:killed|dead|died|deaths?|fatalities)\b|\b(?:killed|killing|death toll|deaths?)\b(?:\W+\w+){0,4}\W+(?:\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten)\b|(?:\d+|دو|تین|چار|پانچ|چھ|سات|آٹھ|نو|دس)\s+(?:\S+\s+){0,3}(?:ہلاک|جاں بحق|جان کی بازی|موت|اموات|کی جان)/i;

/**
 * What the reader must find in the short version: the subject of a reaction, and the number of deaths.
 * @param {any} story @param {any} english @param {any} urdu Checked texts. @param {string} source
 * @returns {string | null} What is missing.
 */
function missingFact(story, english, urdu, source) {
  const short = `${english.headline} ${english.what_happened}`;
  if (story.kind === 'reaction') {
    const subject = [...conceptsOf(typeof story.reaction_to === 'string' ? story.reaction_to : '')];
    const inText = conceptsOf(short);
    if (subject.length === 0 || subject.filter((word) => inText.has(word)).length < subject.length / 3) return 'the short version does not say which event the reaction is about';
    // "Recent military actions" is not enough when the source says where they were.
    const places = placesOf(short);
    const named = placesOf(source).filter((place) => !places.includes(place));
    if (places.length < 2 && named.length > 0) return `the short version does not say which event the reaction is about: the source names ${named.slice(0, 4).join(', ')}`;
  }
  if (Number.isInteger(story.deaths) && story.deaths > 1 && numbersIn(source).includes(story.deaths)) {
    for (const text of [short, `${urdu.headline} ${urdu.what_happened}`]) if (!numbersIn(text).includes(story.deaths)) return 'the short version does not give the number of deaths in both languages';
  } else if (DEATHS.test(short) && numbersIn(short).length === 0 && COUNTED_DEATHS.test(source)) return 'the short version says that people died, but not how many';
  return null;
}

/** True when a text has the name, also with another ending: "Houthi" and "Houthis". "Havana, Cuba" needs both parts. @param {string} text @param {unknown} name */
function hasName(text, name) {
  const wordsOf = (/** @type {string} */ value) => normalizeTitle(value.replace(/\b([A-Z])\.([A-Z])\b\.?/g, '$1$2')).split(' ').filter(Boolean);
  const words = wordsOf(text);
  return String(name).split(/[,،]/).map(wordsOf).filter((part) => part.length > 0).every((part) => {
    const long = part.filter((word) => word.length > 2);
    return (long.length > 0 ? long : part).some((word) => words.some((other) => other.startsWith(word.length > 3 ? word.slice(0, -1) : word)));
  });
}

/** @param {any} pair @returns {boolean} */
const isPair = (pair) => [pair?.english, pair?.urdu].every((name) => typeof name === 'string' && name.trim() !== '' && !NOTHING.test(name.trim()));

/** A claim of one side needs its name and a word such as "say" in the headline and in the first sentence. @param {any} story @param {any} english @param {any} urdu Checked texts. */
function hidesClaim(story, english, urdu) {
  // What a side says about its own action, such as "we bombed Havana", is not disputed.
  if (!isPair(story.claim_by) || story.claim_about === 'own_reason') return false;
  return [english.headline, sentencesOf(english.what_happened)[0] ?? ''].some((text) => !hasName(text, story.claim_by.english) || !ATTRIBUTION.test(text))
    || [urdu.headline, sentencesOf(urdu.what_happened)[0] ?? ''].some((text) => !hasName(text, story.claim_by.urdu) || !URDU_ATTRIBUTION.test(text));
}

/** The place, and names and numbers that only one language has. @param {any} story @param {any} english @param {any} urdu Checked texts. @returns {string | null} */
function unequalFact(story, english, urdu) {
  const [en, ur] = [english, urdu].map((content) => `${content.headline} ${content.what_happened}`);
  // A reader in Pakistan knows where Rawalpindi is.
  const isPlaceIn = (/** @type {string} */ text, /** @type {string} */ place) => hasName(text, place.replace(/[,،]\s*(?:Pakistan|پاکستان)\s*$/i, ''));
  if (isPair(story.place) && !(isPlaceIn(en, story.place.english) && isPlaceIn(ur, story.place.urdu))) return `the short version does not say in both languages where it happened: ${story.place.english}`;
  const name = (Array.isArray(story.names) ? story.names : []).filter(isPair).find((/** @type {any} */ pair) => hasName(en, pair.english) !== hasName(ur, pair.urdu));
  if (name) return `only one language of the short version names ${name.english}`;
  const numbers = unequalNumbers(en, ur);
  return numbers.length > 0 ? `only one language of the short version has the number ${numbers[0]}` : null;
}

const DAY_MS = 86400000;

/** The end of the given day or month, or null. @param {unknown} value "2026-02-24" or "2026-02". */
function dateMs(value) {
  const [, year, month, day] = /^(20\d\d)-(\d\d)(?:-(\d\d))?$/.exec(String(value ?? '').trim()) ?? [];
  if (!year) return null;
  return day ? Date.UTC(Number(year), Number(month) - 1, Number(day) + 1) : Date.UTC(Number(year), Number(month), 1);
}

/**
 * Old news in a new article: "weak" when nothing is new, and an error when the headline tells the old event again.
 * After the last try such a story is weak too: an old headline must not be in the email.
 * @param {any} story @param {string} headline @param {number | undefined} publishedMs @param {number} oldDays @param {boolean} isLastTry
 */
function checkAge(story, headline, publishedMs, oldDays, isLastTry) {
  const happened = dateMs(story.event_date);
  if (happened === null || !publishedMs || publishedMs - happened <= oldDays * DAY_MS) return { isWeak: false };
  const newFact = typeof story.new_fact === 'string' && !NOTHING.test(story.new_fact.trim()) ? story.new_fact : '';
  const old = conceptsOf(typeof story.old_event === 'string' ? story.old_event : '');
  const fresh = [...conceptsOf(newFact)].filter((word) => !old.has(word));
  const oldNumbers = numbersIn(typeof story.old_event === 'string' ? story.old_event : '');
  const freshNumbers = numbersIn(newFact).filter((number) => !oldNumbers.includes(number));
  if (fresh.length === 0 && freshNumbers.length === 0) return { isWeak: true };
  // The news can be a number, such as a debt of 1.7 trillion rupees.
  const headlineNumbers = numbersIn(headline);
  if (freshNumbers.some((number) => headlineNumbers.includes(number))) return { isWeak: false };
  const inHeadline = conceptsOf(headline);
  if (fresh.filter((word) => inHeadline.has(word)).length >= Math.min(2, Math.max(1, fresh.length))) return { isWeak: false };
  if (!isLastTry) throw new Error('the main event is old, and the headline does not give the new fact');
  return { isWeak: true };
}

/**
 * Checks the written stories one by one, so a fault in one story does not stop the others.
 * In the last try a faulty reading version is left out, because the short version is still good.
 * @param {string} text
 * @param {StoryRequest[]} requests
 * @param {{ isLastTry?: boolean, mayWait?: boolean, oldDays?: number }} [options] mayWait: a story that is not in this email is not saved with a fault.
 * @returns {{ stories: any[], refused: Array<{ story_ref: number, reason: string }>, weak: number[] }} weak: old news without anything new.
 */
export function validateWriting(text, requests, { isLastTry = false, mayWait = false, oldDays = 7 } = {}) {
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
      if (checkAge(story, english.headline ?? '', request.published_ms, oldDays, isLastTry).isWeak) {
        weak.push(request.story_ref);
        return [];
      }
      const short = fitBoth(english.what_happened ?? '', urdu.what_happened ?? '', request.short_max);
      if (Math.max(short.english.length, short.urdu.length) > request.short_max * 1.1) throw new Error('short version is too long');
      if (request.needs_attribution && !ATTRIBUTION.test(`${english.headline} ${short.english}`)) throw new Error('does not say whose claim it is');
      /** @type {{ english: string[] | null, urdu: string[] | null }} */
      let reading = { english: null, urdu: null };
      const shorts = /** @type {const} */ ([{ ...english, what_happened: short.english }, { ...urdu, what_happened: short.urdu }]);
      // Also refused in the last try: a claim must never look like a fact.
      if (hidesClaim(story, ...shorts)) throw new Error(`the headline and the first sentence must say in both languages whose claim it is: ${story.claim_by.english}`);
      let note = missingFact(story, ...shorts, request.source_text) ?? unequalFact(story, ...shorts);
      if (note && (!isLastTry || mayWait)) throw new Error(note);
      try {
        reading = checkReading(story, request, knownNumbers, isLastTry);
      } catch (error) {
        if (!isLastTry) throw error;
        note = `${note ? `${note}; ` : ''}saved without reading version: ${/** @type {Error} */ (error).message}`;
      }
      const changed = typeof story.what_changed === 'string' && !NOTHING.test(story.what_changed.trim()) ? story.what_changed.trim().slice(0, 300) : '';
      return [{
        story_ref: request.story_ref,
        what_changed: request.has_previous && changed && inventedNumbers(changed, knownNumbers).length === 0 ? changed : null,
        english: { ...english, what_happened: short.english, reading: reading.english, kind: story.kind === 'reaction' ? 'reaction' : 'event' },
        urdu: { ...urdu, what_happened: short.urdu, reading: reading.urdu },
        note,
      }];
    } catch (error) {
      refused.push({ story_ref: request.story_ref, reason: /** @type {Error} */ (error).message });
      return [];
    }
  });
  return { stories, refused, weak };
}
