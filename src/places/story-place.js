// Decides in code whether a story belongs to Pakistan or World, and in which country it happened.
// Gemini sorts titles, but
// only the finished text shows where the event was and who took part. Used before the final choice
// of stories.
import { sentencesOf } from '../text/check-text.js';
import { countriesIn, countryById, readCountries } from './countries.js';
import { isPlaceInPakistan, namesPakistan } from './pakistan.js';

// "Worldwide" is not a place. A real place is used, or none.
const VAGUE_PLACE =
  /^(?:(?:the )?(?:whole |entire )?world(?:wide)?|global(?:ly)?|international(?:ly)?(?! (?:space|airport|waters?|border))|around the (?:world|globe)|various|several|multiple|many|different|unknown|unspecified|online|(?:the )?internet|not (?:specified|stated|given|named|applicable)|n\/a|none|null)\b|^(?:دنیا بھر|پوری دنیا|دنیا|عالمی|عالمگیر|بین الاقوامی(?! (?:خلائی|ہوائی|سرحد))|مختلف|متعدد|کئی|آن لائن|انٹرنیٹ|نامعلوم)(?![\p{L}\p{M}])/iu;

/** True for "Worldwide", "Various countries" or "دنیا بھر". @param {unknown} place */
export const isVaguePlace = (place) =>
  typeof place !== 'string' || place.trim() === '' || VAGUE_PLACE.test(place.trim());

const IN_BEFORE = /(?:^|\s)(?:in|on|at|near|inside|across|off|hits?|strikes?)(?: the)?$/i;
const IN_AFTER = /^(?:میں|پر|کے قریب|کے ساحل)/;

/**
 * The country where the event of a title or sentence probably happened: "US strikes on Cuba" is
 * Cuba.
 * @param {string} text
 * @returns {string | null} An id.
 */
export function mainCountryOf(text) {
  const { words, mentions } = readCountries(text);
  const abroad = mentions.filter(({ id }) => id !== 'pakistan');
  const place = abroad.find(
    ({ start, end }) =>
      IN_BEFORE.test(words.slice(Math.max(0, start - 2), start).join(' ')) ||
      IN_AFTER.test(words.slice(end, end + 2).join(' ')),
  );
  return (place ?? abroad[0])?.id ?? null;
}

/**
 * True when a title names other countries and nothing of Pakistan. India or Afghanistan alone is
 * often news about Pakistan.
 * @param {string} title
 */
export function isFromAbroad(title) {
  return (
    !namesPakistan(title) && countriesIn(title).some((id) => !['india', 'afghanistan'].includes(id))
  );
}

// Pakistan is only an example or feels an effect here: it takes no part in the event.
const ONLY_NAMED =
  /\b(?:such as|like|as in|similar to|compared (?:with|to)|for (?:countries|importers|buyers|economies))\b[^.;]*\bPakistan\b|\b(?:affect|impact|hurt|raise costs|worry)\w*\b[^.;]*\bPakistan\b|پاکستان جیسے|پاکستان سمیت (?:درآمد|ترقی پذیر|دیگر ترقی)/i;
const PRICE_IN_RUPEES = /\bRs\.?\s?\d|\brupees?\b|روپے|روپیہ/i;

/** @param {any} content @returns {string[]} The headline and each sentence of the short version. */
const linesOf = (content) =>
  content ? [content.headline ?? '', ...sentencesOf(content.what_happened ?? '')] : [];

const SPORT =
  /\b(?:sports?|sporting|match(?:es)?|cricket\w*|football\w*|soccer|hockey|tennis|squash|badminton|golf\w*|snooker|chess|rugby|baseball|basketball|volleyball|kabaddi|box(?:er|ing)|wrestl\w+|athlet\w+|marathon|race[sr]?|racing|grand prix|formula (?:1|one)|olympi\w+|medals?|teams?|squad|players?|captain|coach(?:es)?|bat(?:ter|sman|ting)\w*|bowl(?:er|ing)\w*|wickets?|innings|t20s?|odis?|league|cup|champion\w*|tournament|stadium|goals?|referee|umpire|fifa|icc|pcb|psl|ipl|ufc)\b|کھیل|کھلاڑی|میچ|کرکٹ|فٹ ?بال|ہاکی|ٹینس|اسکواش|ٹیم|کپتان|کوچ|ٹورنامنٹ|چیمپئن|چیمپیئن|ورلڈ کپ|لیگ|اولمپک|تمغ|میڈل|ایتھلیٹ|اسٹیڈیم|بولر|بیٹر|وکٹ|اننگز|باکس[رن]|میراتھن|کبڈی|ریس(?![\p{L}])/iu;
const TECHNOLOGY =
  /\b(?:apps?|software|AI|artificial intelligence|smartphones?|chips?|hackers?|hacking|cyber\w*|internet|websites?|computers?|algorithms?|robots?|desktop|chatbots?|operating system|source code)\b|ایپ(?![\p{L}])|سافٹ ?ویئر|اے آئی|مصنوعی ذہانت|اسمارٹ ?فون|ہیکر|سائبر|انٹرنیٹ|ویب سائٹ|کمپیوٹر|روبوٹ|چیٹ بوٹ/giu;

/**
 * A story can keep the section of an older report. Clear cases are corrected: a spy case is not
 * Sport, and an app without any country is Technology.
 * @param {any} story
 * @param {any[]} contents
 */
function checkedSection({ category }, contents) {
  const text = contents
    .map((content) => `${content.headline ?? ''} ${content.what_happened ?? ''}`)
    .join(' ');
  if (category === 'sport' && !SPORT.test(text)) return 'world';
  const isNowhere =
    contents.length > 0 &&
    !namesPakistan(text) &&
    countriesIn(text).length === 0 &&
    !PRICE_IN_RUPEES.test(text);
  if (
    ['pakistan', 'world'].includes(category) &&
    isNowhere &&
    new Set((text.match(TECHNOLOGY) ?? []).map((word) => word.toLowerCase())).size >= 2
  )
    return 'technology';
  return category;
}

/**
 * The country of a place such as "Havana, Cuba". The last name is the country.
 * @param {unknown} place
 * @returns {string | null}
 */
function countryOfPlace(place) {
  if (isVaguePlace(place)) return null;
  if (isPlaceInPakistan(String(place))) return 'pakistan';
  return countriesIn(String(place)).at(-1) ?? null;
}

/**
 * The section, country and region of a finished story. A story of Business, Technology, Sport or
 * Entertainment keeps its section.
 * @param {{ category: string, country?: string | null, world_region?: string | null,
 *   is_ai?: boolean, content_en?: any, content_ur?: any }} input
 * @returns {{ category: string, country: string | null, world_region: string | null }}
 */
export function placeOfStory(input) {
  const story = {
    ...input,
    category: checkedSection(input, [input.content_en, input.content_ur].filter(Boolean)),
  };
  const known = {
    category: story.category,
    country: isVaguePlace(story.country) ? null : (story.country ?? null),
    world_region: story.world_region ?? null,
  };
  const contents = [story.content_en, story.content_ur].filter(Boolean);
  const where = contents.map((content) => countryOfPlace(content.place)).find(Boolean) ?? null;
  const at = (/** @type {string | null} */ id, category = story.category) => {
    const country = countryById(id);
    return country
      ? { category, country: country.name, world_region: country.region }
      : { ...known, category };
  };
  if (!['pakistan', 'world'].includes(story.category)) return at(where);
  if (where === 'pakistan') return at('pakistan', 'pakistan');

  const lines = contents.map(linesOf);
  const takesPart = (/** @type {string} */ line) => namesPakistan(line) && !ONLY_NAMED.test(line);
  const inHeadline = lines.some(([headline]) => takesPart(headline));
  // A foreign story is moved to Pakistan only when its headline is about Pakistan.
  if (inHeadline || (story.category === 'pakistan' && lines.some((all) => all.some(takesPart))))
    return at('pakistan', 'pakistan');

  const sorted = countriesIn(known.country).find((id) => id !== 'pakistan') ?? null;
  const named =
    lines.map(([headline]) => mainCountryOf(headline)).find(Boolean) ??
    lines.map(([, first]) => mainCountryOf(first ?? '')).find(Boolean) ??
    null;
  // The sorted country is a guess from the titles. The text decides when it does not name that
  // country.
  const isNamed = sorted && lines.flat().some((line) => countriesIn(line).includes(sorted));
  const abroad = where ?? (isNamed ? sorted : null) ?? named ?? sorted;
  if (!abroad)
    return story.category === 'world' && known.country === 'Pakistan'
      ? { ...known, country: null }
      : known;
  if (story.category === 'pakistan' && !where && !sorted) {
    // Without a place, prices in rupees are from here, and an original title about India or
    // Afghanistan is often about Pakistan.
    const text = lines.flat().join(' ');
    if (PRICE_IN_RUPEES.test(text) && !countriesIn(text).includes('india'))
      return at('pakistan', 'pakistan');
    if (story.is_ai === false && !lines.some(([headline]) => isFromAbroad(headline)))
      return at('pakistan', 'pakistan');
  }
  return at(abroad, 'world');
}
