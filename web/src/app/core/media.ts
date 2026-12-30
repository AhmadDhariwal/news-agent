export function pictureUrl(value: string | null) {
  if (!value) return null;
  if (/^\/api\/pictures\/[a-z]+$/.test(value)) return value;
  if (!/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    url.protocol = 'https:';
    return url.href;
  } catch {
    return null;
  }
}
export function videoUrl(id: unknown) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id)
    ? 'https://www.youtube-nocookie.com/embed/' + id
    : null;
}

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

/** The first complete sentences of a text. */
export function excerpt(text: string, lang: string, limit = 2) {
  const parts = [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text)];
  let result = '',
    count = 0;
  for (const part of parts) {
    result += part.segment;
    if (!endsWithShortForm(result) && ++count === limit) break;
  }
  return result.trim();
}
