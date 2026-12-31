// Groups articles about the same event, using title similarity plus number and direction checks.
import { normalizeTitle } from '../text/normalize.js';

const TENS_WORDS = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const UNIT_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
};

const NUMBER_WORDS = {
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  thirteen: '13',
  fourteen: '14',
  fifteen: '15',
  sixteen: '16',
  seventeen: '17',
  eighteen: '18',
  nineteen: '19',
  twenty: '20',
  thirty: '30',
  forty: '40',
  fifty: '50',
  sixty: '60',
  seventy: '70',
  eighty: '80',
  ninety: '90',
  dozen: '12',
  dozens: '12',
  hundred: '100',
  thousand: '1000',
  million: '1000000',
  billion: '1000000000',
  first: '1',
  second: '2',
  third: '3',
  fourth: '4',
  fifth: '5',
  sixth: '6',
  seventh: '7',
  eighth: '8',
  ninth: '9',
  tenth: '10',
  صفر: '0',
  ایک: '1',
  دو: '2',
  تین: '3',
  چار: '4',
  پانچ: '5',
  چھ: '6',
  چھے: '6',
  سات: '7',
  آٹھ: '8',
  نو: '9',
  دس: '10',
  گیارہ: '11',
  بارہ: '12',
  تیرہ: '13',
  چودہ: '14',
  پندرہ: '15',
  سولہ: '16',
  سترہ: '17',
  اٹھارہ: '18',
  انیس: '19',
  بیس: '20',
  اکیس: '21',
  بائیس: '22',
  تئیس: '23',
  چوبیس: '24',
  پچیس: '25',
  چھبیس: '26',
  ستائیس: '27',
  اٹھائیس: '28',
  انتیس: '29',
  تیس: '30',
  چالیس: '40',
  پچاس: '50',
  ساٹھ: '60',
  ستر: '70',
  اسی: '80',
  نوے: '90',
  سو: '100',
  ہزار: '1000',
  ہزاروں: '1000',
  لاکھ: '100000',
  لاکھوں: '100000',
  کروڑ: '10000000',
  کروڑوں: '10000000',
  ارب: '1000000000',
  اربوں: '1000000000',
  درجن: '12',
  درجنوں: '12',
  پہلا: '1',
  پہلے: '1',
  پہلی: '1',
  دوسرا: '2',
  دوسرے: '2',
  دوسری: '2',
  تیسرا: '3',
  تیسرے: '3',
  تیسری: '3',
  چوتھا: '4',
  چوتھے: '4',
  چوتھی: '4',
  پانچواں: '5',
  پانچویں: '5',
  چھٹا: '6',
  چھٹے: '6',
  چھٹی: '6',
  ساتواں: '7',
  ساتویں: '7',
  آٹھواں: '8',
  آٹھویں: '8',
  نواں: '9',
  نویں: '9',
  دسواں: '10',
  دسویں: '10',
};

/** @type {Array<[RegExp, string]>} Multi-word phrases checked before single words. */
const DIRECTION_PHRASES = [
  [
    /\b(?:defeated by|beaten by|lost to|loses to|lose to|suffers? defeat|suffered defeat|faces? defeat|faced defeat|handed defeat|goes? down to|went down to|falls? to|fell to|bowed? out|knocked out|crashed? out)\b/g,
    'loss',
  ],
  [/\b(?:edge past|edged past|comes? from behind to beat)\b/g, 'win'],
  [/\b(?:held to draw|ends? in draw|ended in draw|ends? in a draw|ended in a draw)\b/g, 'draw'],
  [
    /\b(?:record high|all time high|alltime high|moves? up|moved up|goes? up|went up|ticks? up|edges? up|climbs? up|rate hike|price hike)\b/g,
    'up',
  ],
  [
    /\b(?:record low|all time low|alltime low|moves? down|moved down|goes? down|went down|ticks? down|edges? down|slips? down|rate cut|price cut)\b/g,
    'down',
  ],
  [
    /\b(?:does not|do not|did not|will not|would not|cannot|can not|could not|is not|are not|was not|were not|has not|have not|wont|dont|didnt|cant|isnt|arent|hasnt|havent)\b/g,
    'neg',
  ],
  [/(?:شکست دی|شکست دے|مات دی|مات دے|ہرا دیا|ہرا کر)/g, 'win'],
  [/(?:شکست کھا|کو شکست|سے شکست|مات کھا|ہار گیا|ہار گئی|ہار گئے|ہارتے)/g, 'loss'],
  [/(?:بے نتیجہ|برابر رہا|برابر رہی)/g, 'draw'],
  [/(?:اضافہ ہو|اضافہ کر|بڑھ گیا|بڑھ گئی|بڑھ گئے|مہنگا ہو|مہنگی ہو)/g, 'up'],
  [/(?:کمی ہو|کمی کر|کم ہو|گر گیا|گر گئی|گر گئے|سستا ہو|سستی ہو)/g, 'down'],
];

/** @type {Record<string, string>} */
const DIRECTION_WORDS = Object.fromEntries(
  Object.entries({
    up: [
      'rise',
      'rises',
      'rising',
      'rose',
      'risen',
      'increase',
      'increases',
      'increased',
      'increasing',
      'up',
      'surge',
      'surges',
      'surged',
      'surging',
      'jump',
      'jumps',
      'jumped',
      'gain',
      'gains',
      'gained',
      'hike',
      'hikes',
      'hiked',
      'soar',
      'soars',
      'soared',
      'climb',
      'climbs',
      'climbed',
      'rally',
      'rallies',
      'rallied',
      'rebound',
      'rebounds',
      'rebounded',
      'higher',
      'boost',
      'boosts',
      'boosted',
      'grow',
      'grows',
      'grew',
      'growth',
      'appreciate',
      'appreciates',
      'appreciated',
      'strengthen',
      'strengthens',
      'strengthened',
      'اضافہ',
      'اضافے',
      'بڑھ',
      'بڑھا',
      'بڑھی',
      'بڑھے',
      'بڑھتی',
      'بڑھتے',
      'بڑھتا',
      'بڑھوتری',
      'بڑھایا',
      'بڑھائی',
      'بڑھائے',
      'تیزی',
      'مہنگا',
      'مہنگی',
      'مہنگے',
      'اوپر',
      'بلند',
      'بلندی',
      'بہتری',
      'مضبوط',
    ],
    down: [
      'fall',
      'falls',
      'falling',
      'fell',
      'fallen',
      'drop',
      'drops',
      'dropped',
      'dropping',
      'decrease',
      'decreases',
      'decreased',
      'decreasing',
      'down',
      'decline',
      'declines',
      'declined',
      'declining',
      'slump',
      'slumps',
      'slumped',
      'plunge',
      'plunges',
      'plunged',
      'dip',
      'dips',
      'dipped',
      'cut',
      'cuts',
      'slash',
      'slashes',
      'slashed',
      'sink',
      'sinks',
      'sank',
      'tumble',
      'tumbles',
      'tumbled',
      'slide',
      'slides',
      'slid',
      'lower',
      'shrink',
      'shrinks',
      'shrank',
      'weaken',
      'weakens',
      'weakened',
      'crash',
      'crashes',
      'crashed',
      'depreciate',
      'depreciates',
      'depreciated',
      'کمی',
      'گراوٹ',
      'گر',
      'گرا',
      'گری',
      'گرے',
      'گرتی',
      'گرتے',
      'گرتا',
      'نیچے',
      'سستا',
      'سستی',
      'سستے',
      'مندا',
      'مندی',
      'کم',
      'گھٹ',
      'گھٹا',
      'گھٹی',
      'گھٹایا',
      'کمزور',
      'تنزلی',
      'نقصان',
    ],
    win: [
      'win',
      'wins',
      'won',
      'winning',
      'winner',
      'winners',
      'victory',
      'victories',
      'beat',
      'beats',
      'defeat',
      'defeats',
      'defeated',
      'thrash',
      'thrashes',
      'thrashed',
      'crush',
      'crushes',
      'crushed',
      'triumph',
      'triumphs',
      'triumphed',
      'clinch',
      'clinches',
      'clinched',
      'outclass',
      'outclasses',
      'outclassed',
      'qualify',
      'qualifies',
      'qualified',
      'جیت',
      'جیتا',
      'جیتی',
      'جیتے',
      'جیتنے',
      'فتح',
      'ہرایا',
      'ہرا',
      'کامیابی',
      'کامیاب',
      'فاتح',
      'سرخرو',
      'برتری',
    ],
    loss: [
      'lose',
      'loses',
      'lost',
      'losing',
      'loss',
      'losses',
      'loser',
      'beaten',
      'eliminated',
      'ہار',
      'ہارا',
      'ہاری',
      'ہارے',
      'ہارنے',
      'شکست',
      'ناکامی',
      'ناکام',
      'مات',
    ],
    draw: ['draw', 'drawn', 'draws', 'tie', 'tied', 'stalemate', 'برابر', 'ڈرا', 'ٹائی'],
    approve: [
      'approve',
      'approves',
      'approved',
      'pass',
      'passes',
      'passed',
      'accept',
      'accepts',
      'accepted',
      'allow',
      'allows',
      'allowed',
      'lift',
      'lifts',
      'lifted',
      'open',
      'opens',
      'opened',
      'reopen',
      'reopens',
      'reopened',
      'resume',
      'resumes',
      'resumed',
      'extend',
      'extends',
      'extended',
      'release',
      'releases',
      'released',
      'freed',
      'acquit',
      'acquits',
      'acquitted',
      'bail',
      'agree',
      'agrees',
      'agreed',
      'appoint',
      'appoints',
      'appointed',
      'منظور',
      'منظوری',
      'کھول',
      'کھولا',
      'کھولی',
      'کھل',
      'بحال',
      'بحالی',
      'رہا',
      'رہائی',
      'بری',
      'ضمانت',
      'توسیع',
      'اجازت',
      'تعینات',
      'اتفاق',
    ],
    reject: [
      'reject',
      'rejects',
      'rejected',
      'block',
      'blocks',
      'blocked',
      'veto',
      'vetoes',
      'vetoed',
      'refuse',
      'refuses',
      'refused',
      'deny',
      'denies',
      'denied',
      'ban',
      'bans',
      'banned',
      'close',
      'closes',
      'closed',
      'shut',
      'shuts',
      'shutdown',
      'suspend',
      'suspends',
      'suspended',
      'cancel',
      'cancels',
      'cancelled',
      'canceled',
      'halt',
      'halts',
      'halted',
      'stop',
      'stops',
      'stopped',
      'delay',
      'delays',
      'delayed',
      'postpone',
      'postpones',
      'postponed',
      'arrest',
      'arrests',
      'arrested',
      'detain',
      'detains',
      'detained',
      'convict',
      'convicts',
      'convicted',
      'jail',
      'jailed',
      'sentence',
      'sentenced',
      'dismiss',
      'dismisses',
      'dismissed',
      'sack',
      'sacked',
      'resign',
      'resigns',
      'resigned',
      'oust',
      'ousted',
      'fail',
      'fails',
      'failed',
      'مسترد',
      'رد',
      'بند',
      'بندش',
      'پابندی',
      'معطل',
      'معطلی',
      'منسوخ',
      'منسوخی',
      'ملتوی',
      'تاخیر',
      'روک',
      'روکا',
      'روکی',
      'گرفتار',
      'گرفتاری',
      'قید',
      'سزا',
      'برطرف',
      'استعفی',
      'انکار',
    ],
    neg: ['no', 'not', 'never', 'without', 'نہیں', 'نہ', 'بغیر', 'خلاف'],
  }).flatMap(([tag, words]) => words.map((word) => [word, tag])),
);

/** Converts Urdu and Arabic-Indic digits to ASCII 0-9. @param {string} text */
export function toAsciiDigits(text) {
  return String(text ?? '')
    .replace(/[\u06f0-\u06f9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

/**
 * The same trigram method as PostgreSQL's pg_trgm, for text that is already normalized.
 * @param {string} text
 */
export function trigrams(text) {
  const result = new Set();
  for (const word of text.split(' ').filter(Boolean)) {
    const chars = Array.from(`  ${word} `);
    for (let i = 0; i + 2 < chars.length; i += 1) result.add(chars.slice(i, i + 3).join(''));
  }
  return result;
}

/** @param {string} a @param {string} b @returns {number} From 0 to 1. */
export function similarity(a, b) {
  const left = trigrams(a);
  const right = trigrams(b);
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared += 1;
  return shared / (left.size + right.size - shared);
}

/**
 * Extracts normalized numeric values, number words and ordinals in English and Urdu.
 * @param {string} title
 * @returns {string[]}
 */
export function extractNumbers(title) {
  const digits = toAsciiDigits(title).replace(/(?<=\d),(?=\d)/g, '');
  const found = new Set();
  for (const [value] of digits.matchAll(/\d+(?:\.\d+)?/g)) {
    const num = Number(value);
    found.add(Number.isFinite(num) ? String(num) : value);
  }
  const words = normalizeTitle(digits).split(' ').filter(Boolean);
  for (let i = 0; i < words.length; i += 1) {
    const tens = TENS_WORDS[/** @type {keyof typeof TENS_WORDS} */ (words[i])];
    const unit = UNIT_WORDS[/** @type {keyof typeof UNIT_WORDS} */ (words[i + 1])];
    if (tens !== undefined && unit !== undefined) {
      found.add(String(tens + unit));
      i += 1;
      continue;
    }
    const mapped = NUMBER_WORDS[/** @type {keyof typeof NUMBER_WORDS} */ (words[i])];
    if (mapped !== undefined) found.add(mapped);
  }
  return [...found].sort();
}

/**
 * Extracts direction, outcome and polarity tags in English and Urdu.
 * @param {string} title
 * @returns {string[]}
 */
export function extractDirections(title) {
  let text = normalizeTitle(toAsciiDigits(title));
  const tags = new Set();
  for (const [pattern, tag] of DIRECTION_PHRASES) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      tags.add(tag);
      text = text.replace(pattern, ' ');
    }
  }
  for (const word of text.split(' ')) {
    const tag = DIRECTION_WORDS[word];
    if (tag) tags.add(tag);
  }
  return [...tags].sort();
}

/**
 * Order-sensitive token similarity (LCS Dice coefficient), so "A beats B" and "B beats A" stay
 * separate.
 * @param {string} a Normalized text.
 * @param {string} b Normalized text.
 */
export function tokenOrderSimilarity(a, b) {
  const left = a.split(' ').filter(Boolean);
  const right = b.split(' ').filter(Boolean);
  if (left.length === 0 || right.length === 0) return 0;
  let prev = new Array(right.length + 1).fill(0);
  for (const token of left) {
    const curr = new Array(right.length + 1).fill(0);
    for (let j = 0; j < right.length; j += 1) {
      curr[j + 1] = token === right[j] ? prev[j] + 1 : Math.max(prev[j + 1], curr[j]);
    }
    prev = curr;
  }
  return (2 * prev[right.length]) / (left.length + right.length);
}

/** @param {string[]} a @param {string[]} b */
function sameSorted(a, b) {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

/**
 * Allows automatic merging only when two titles are almost identical (including word order)
 * and their numbers and direction words agree in English and Urdu.
 * @param {string} titleA
 * @param {string} titleB
 * @param {number} [minSimilarity]
 */
export function canAutoMerge(titleA, titleB, minSimilarity = 0.78) {
  const normA = normalizeTitle(toAsciiDigits(titleA).replace(/(?<=\d),(?=\d)/g, ''));
  const normB = normalizeTitle(toAsciiDigits(titleB).replace(/(?<=\d),(?=\d)/g, ''));
  if (!normA || !normB) return false;
  if (similarity(normA, normB) < minSimilarity) return false;
  if (tokenOrderSimilarity(normA, normB) < minSimilarity) return false;
  if (!sameSorted(extractNumbers(titleA), extractNumbers(titleB))) return false;
  if (!sameSorted(extractDirections(titleA), extractDirections(titleB))) return false;
  return true;
}

/**
 * Joins articles that are linked by pairs, so A-B and B-C give one group.
 * @template {{ id: number }} T
 * @param {T[]} articles
 * @param {Array<{ a: number, b: number }>} pairs
 * @returns {T[][]}
 */
export function groupByPairs(articles, pairs) {
  const parent = new Map(articles.map((article) => [article.id, article.id]));
  const find = (/** @type {number} */ id) => {
    let root = id;
    while (parent.get(root) !== root) root = /** @type {number} */ (parent.get(root));
    parent.set(id, root);
    return root;
  };
  for (const { a, b } of pairs) {
    if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b));
  }
  const groups = new Map();
  for (const article of articles) {
    const root = find(article.id);
    groups.set(root, [...(groups.get(root) ?? []), article]);
  }
  return [...groups.values()];
}
