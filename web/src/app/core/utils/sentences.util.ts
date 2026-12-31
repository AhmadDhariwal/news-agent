// A dot after these does not end a sentence. Titles, money, dates and places in news texts.
const SHORT_FORMS = new Set(
  (
    'rs dr mr mrs ms prof gen lt col maj capt cmdr brig adm sgt insp sen rep gov pres hon rev st jr sr ' +
    'no nos vs inc ltd co corp bros govt dept univ approx est fig vol art sec etc al ' +
    'jan feb mar apr jun jul aug sep sept oct nov dec mon tue tues wed thu thur thurs fri sat sun'
  ).split(' '),
);
// Urdu names of English letters, as in "ایس۔ کے۔ مروان". The second group are also normal words.
const URDU_LETTERS = new Set(
  'اے بی سی ڈی ای ایف جے کے ایل ایم این او کیو آر ایس ٹی یو وی ڈبلیو ایکس وائی'.split(' '),
);
const URDU_LETTERS_OR_WORDS = new Set('آئی جی پی ایچ'.split(' '));

/** True when the dot at the end of the text belongs to "J.D.", "Rs.", "U.S.", "Dr." and similar. */
function endsWithShortForm(text: string) {
  const end = text.trimEnd();
  // One letter and a dot: initials, U.S., a.m.
  if (/(?:^|[^\p{L}\p{N}])(?:\p{L}\.\s?)*[A-Za-z]\.$/u.test(end)) return true;
  const word = /([A-Za-z]+)\.$/.exec(end)?.[1];
  if (word) return SHORT_FORMS.has(word.toLowerCase());
  const urdu = /(?:([\u0600-\u06ff]+)[۔.]\s*)?([\u0600-\u06ff]+)[۔.]$/u.exec(end);
  if (!urdu) return false;
  return (
    URDU_LETTERS.has(urdu[2]) || (URDU_LETTERS_OR_WORDS.has(urdu[2]) && URDU_LETTERS.has(urdu[1]))
  );
}

/** The complete sentences of a text. "Dr." or "Rs." does not end one. */
export function sentences(text: string, lang: string) {
  const result: string[] = [];
  let sentence = '';
  for (const part of new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text)) {
    sentence += part.segment;
    if (endsWithShortForm(sentence)) continue;
    if (sentence.trim()) result.push(sentence.trim());
    sentence = '';
  }
  if (sentence.trim()) result.push(sentence.trim());
  // Some publishers cut their own summary: "The minister said that…" is not a sentence.
  if (result.length > 1 && /(…|\.\.\.)\]?$/.test(result.at(-1)!)) result.pop();
  return result;
}

/** The first complete sentences of a text. */
export function excerpt(text: string, lang: string, limit = 2) {
  return sentences(text, lang).slice(0, limit).join(' ');
}

/** Complete sentences up to this many letters, but always at least one. */
export function opening(text: string, lang: string, letters = 170) {
  let result = '';
  for (const sentence of sentences(text, lang)) {
    const longer = result ? result + ' ' + sentence : sentence;
    if (result && longer.length > letters) break;
    result = longer;
  }
  return result;
}

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const stem = (word: string) =>
  /^[a-z]{5,}$/.test(word) ? word.replace(/(?:ing|ed|es|s)$/, '') : word;

/** True when a sentence tells almost nothing that the headline does not say. */
export function repeats(sentence: string, headline: string) {
  const known = new Set(words(headline).map(stem));
  // Short words such as "the" or "کے" say nothing about the content.
  const important = [
    ...new Set(
      words(sentence)
        .filter((word) => word.length > 3 || /\p{N}/u.test(word))
        .map(stem),
    ),
  ];
  const same = important.filter((word) => known.has(word));
  return important.length === 0 ? sentence.length < 4 : same.length / important.length >= 0.7;
}
