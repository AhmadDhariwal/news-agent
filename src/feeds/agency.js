// Recognises articles that are credited to a news agency. Those are used only through their short
// feed summary.

const LONG_NAMES = [
  ['Reuters', 'reuters|رائٹرز|روئٹرز'],
  ['AFP', 'agence france[- ]presse|اے ایف پی'],
  ['AP', 'associated press(?! of pakistan)|اے پی(?! پی)'],
  ['APP', 'associated press of pakistan|اے پی پی'],
  ['Xinhua', 'xinhua|شنہوا'],
  ['Anadolu', 'anadolu(?: agency)?|انادولو'],
  ['Bloomberg', 'bloomberg'],
  ['agencies', 'agencies|news agency|news agencies|خبر ایجنسی|خبر رساں ادارے|ایجنسیاں'],
];
// Short names are also normal words or parts of words, so they must be in capitals.
const SHORT_NAMES = [
  'AFP',
  'APP',
  'AP',
  'DPA',
  'EFE',
  'ANI',
  'PTI',
  'IANS',
  'INP',
  'PPI',
  'NNI',
  'UPI',
  'TASS',
];
const EDGE = ['(?<![\\p{L}\\p{N}])', '(?![\\p{L}\\p{N}])'];

/** @param {string} before Pattern in front of the name. @param {string} after Pattern behind it. */
function patterns(before, after) {
  return [
    ...LONG_NAMES.map(([name, words]) => ({
      name,
      pattern: new RegExp(`${before}${EDGE[0]}(?:${words})${EDGE[1]}${after}`, 'iu'),
    })),
    ...SHORT_NAMES.map((name) => ({
      name,
      pattern: new RegExp(`${before}${EDGE[0]}${name}${EDGE[1]}${after}`, 'u'),
    })),
  ];
}

const IN_AUTHOR = patterns('', '');
// "told Reuters" and "seen by Reuters" are not credits, so only the usual credit marks count.
const IN_TEXT = [
  ...patterns('[(\\[]\\s*', '\\s*(?:[/,&][^)\\]]{0,40})?[)\\]]'),
  ...patterns('[(\\[][^)\\]]{0,30}[/,&]\\s*', '\\s*[)\\]]'),
  ...patterns('^\\s*(?:[Bb][Yy]\\s+)?', '\\s*(?:[-–—:|/]|\\d|[A-Z][a-z]+ \\d)'),
  ...patterns(
    '(?:[-–—/]|[Ss]ource:|[Cc]ourtesy:?|(?:[Ii]nputs?|[Rr]eporting) (?:from|by))\\s*',
    '\\s*\\.?\\s*$',
  ),
  ...patterns('(?:[Ii]nputs?|[Aa]dditional reporting) (?:from|by)\\s+', ''),
];

/**
 * @param {{ author?: string | null, text?: string | null }} article
 * @returns {string | null} The name of the agency.
 */
export function agencyOf({ author, text }) {
  const credit = IN_AUTHOR.find(({ pattern }) => pattern.test(author ?? ''));
  if (credit) return credit.name;
  return IN_TEXT.find(({ pattern }) => pattern.test(text ?? ''))?.name ?? null;
}
