// Checks and cleans the text that Gemini wrote. A small fault is repaired, a serious one is refused
// with a reason.
import { toAsciiDigits } from '../matching/dedupe.js';

/**
 * How a refusal begins when one text tells two events that no source connects. The second try then
 * gets fewer reports.
 */
export const MIXED_EVENTS = 'the story mixes two events';

const SCALES = /** @type {Record<string, number>} */ ({
  hundred: 100,
  thousand: 1e3,
  lakh: 1e5,
  lakhs: 1e5,
  million: 1e6,
  mn: 1e6,
  crore: 1e7,
  crores: 1e7,
  billion: 1e9,
  bn: 1e9,
  trillion: 1e12,
  k: 1e3,
  m: 1e6,
  سو: 100,
  ہزار: 1e3,
  لاکھ: 1e5,
  ملین: 1e6,
  کروڑ: 1e7,
  ارب: 1e9,
  بلین: 1e9,
  کھرب: 1e11,
  ٹریلین: 1e12,
});
const SMALL_NUMBERS = /** @type {Record<string, number>} */ ({
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  dozen: 12,
  دس: 10,
  گیارہ: 11,
  بارہ: 12,
  تیرہ: 13,
  چودہ: 14,
  پندرہ: 15,
  سولہ: 16,
  سترہ: 17,
  اٹھارہ: 18,
  انیس: 19,
  بیس: 20,
  پچیس: 25,
  تیس: 30,
  چالیس: 40,
  پچاس: 50,
  ساٹھ: 60,
  ستر: 70,
  اسی: 80,
  نوے: 90,
});
// Urdu has its own word for every number up to 99.
const URDU_NUMBERS = (
  'گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس ' +
  'اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس اکیاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر ' +
  'اکہتر بہتر تہتر چوہتر پچہتر چھہتر ستتر اٹھہتر اناسی اسی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے اکیانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے'
).split(' ');
// "بہتر" (72) also means "better", "چون" (54) and "اسی" (80) also have other meanings. They would
// refuse good stories.
URDU_NUMBERS.forEach((word, index) => {
  if (!['بہتر', 'چون', 'اسی'].includes(word)) SMALL_NUMBERS[word] = index + 11;
});
delete SMALL_NUMBERS['اسی'];
const RUPEES = new Set(['روپے', 'روپیہ', 'rupees', 'rs']);
const PAISA = new Set(['پیسے', 'پیسہ', 'paisa', 'paise', 'paisas']);
const POINTS = new Set(['point', 'اعشاریہ']);

const UNITS = /** @type {Record<string, number>} */ ({
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ایک: 1,
  دو: 2,
  تین: 3,
  چار: 4,
  پانچ: 5,
  چھ: 6,
  سات: 7,
  آٹھ: 8,
  نو: 9,
});

/**
 * The numbers in a text, each with the value it has together with its scale word or with the next
 * number.
 * @param {string} text
 * @returns {{ found: number[], parts: Array<{ value: number, start: number, end: number,
 *   values: number[], isDigits: boolean }> }}
 */
function readNumbers(text) {
  const words =
    toAsciiDigits(text)
      .toLowerCase()
      .replace(/(?<=\d)[,٬](?=\d)/g, '')
      .replace(/٫/g, '.')
      .replace(/(\d)([a-z])/g, '$1 $2')
      .match(/\d+(?:\.\d+)?|\p{L}+/gu) ?? [];
  /** @type {number[]} */
  const found = [];
  /** @type {ReturnType<typeof readNumbers>['parts']} */
  const parts = [];
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const start = i;
    let value = /^\d/.test(word) ? Number(word) : (SMALL_NUMBERS[word] ?? UNITS[word]);
    if (value === undefined) continue;
    if (SMALL_NUMBERS[word] >= 20 && UNITS[words[i + 1]]) {
      value += UNITS[words[i + 1]];
      i += 1;
    }
    // "forty-six point eight" and "چھیالیس اعشاریہ آٹھ"
    const decimal = POINTS.has(words[i + 1])
      ? (UNITS[words[i + 2]] ??
        (/^\d$/.test(words[i + 2] ?? '') ? Number(words[i + 2]) : undefined))
      : undefined;
    if (decimal !== undefined) {
      value += decimal / 10;
      i += 2;
    }
    found.push(value);
    let end = i + 1;
    for (; SCALES[words[end]]; end += 1) {
      value *= SCALES[words[end]];
      found.push(value);
    }
    parts.push({ value, start, end, values: [value], isDigits: /^\d/.test(word) });
  }
  // "18 ارب 85 کروڑ" is 18.85 billion, and "36 روپے 82 پیسے" is 36.82.
  parts.forEach((part, index) => {
    const { value, end } = part;
    const next = parts[index + 1];
    if (!next) return;
    let together = null;
    if (next.start === end && value >= 1000 && next.value < value) {
      together = value + next.value;
    } else if (next.start === end + 1 && RUPEES.has(words[end]) && PAISA.has(words[next.end])) {
      together = value + next.value / 100;
    }
    if (together === null) return;
    found.push(together);
    part.values.push(together);
    next.values.push(together);
  });
  return { found, parts };
}

/**
 * All numbers in a text, with and without the scale word behind them ("1.7 trillion" gives 1.7 and
 * 1700000000000).
 * @param {string} text
 */
export const numbersIn = (text) => readNumbers(text).found;

/**
 * Numbers of 10 or more that the source does not have. Another scale or normal rounding is
 * accepted.
 * @param {string} text
 * @param {number[]} known Numbers of the source text.
 */
export function inventedNumbers(text, known) {
  const isKnown = (/** @type {number} */ value) =>
    known.some((other) =>
      [1, 1e2, 1e3, 1e5, 1e6, 1e7, 1e9, 1e12].some(
        (scale) =>
          Math.abs(value - other * scale) <= value * 0.02 ||
          Math.abs(value * scale - other) <= other * 0.02,
      ),
    );
  // "1.7 trillion" is fine when either form is known, so each number is checked together with its
  // scaled forms.
  const plain = numbersIn(
    text.replace(
      new RegExp(`(?<=\\d)\\s*(?:${Object.keys(SCALES).join('|')})(?![\\p{L}])`, 'giu'),
      ' ',
    ),
  );
  return plain.filter((value) => value >= 10 && !isKnown(value));
}

/**
 * Numbers in digits that the other text does not have, in digits or words. A number word alone
 * proves nothing: "انیس" is 19 and the name Anis.
 * @param {string} left @param {string} right
 */
export function unequalNumbers(left, right) {
  const [a, b] = [readNumbers(left).parts, readNumbers(right).parts];
  const missing = (/** @type {typeof a} */ own, /** @type {typeof a} */ other) => {
    const known = other.flatMap(({ values }) => values);
    return own
      .filter(
        ({ values, isDigits }) =>
          isDigits && !values.some((one) => known.some((two) => Math.abs(one - two) <= two * 0.02)),
      )
      .map(({ value }) => value);
  };
  return [...new Set([...missing(a, b), ...missing(b, a)])];
}

/** @param {string} text */
export function sentencesOf(text) {
  return text
    .split(
      /(?<=[۔؟!?])\s+|(?<=[a-z0-9)”"'%]\.["”’)]?)(?<!\b(?:Mr|Mrs|Ms|Dr|Gen|Lt|Col|Maj|Capt|Sen|Rep|Gov|Prof|St|No|Rs|vs)\.)\s+(?=[A-Z“"‘'\d])/u,
    )
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Keeps only complete sentences, at most max characters. A text that was cut in the middle loses
 * its last part.
 * @param {string} text @param {number} [max]
 */
export function wholeSentences(text, max = Infinity) {
  const parts = sentencesOf(text.trim());
  const last = parts.at(-1) ?? '';
  const isCut = /(?:…|\.\.\.)[\])}"'”’]*$/.test(last);
  // A summary of one line often has no full stop. It is complete when nothing shows that it was
  // cut.
  if (isCut || (parts.length > 1 && !/[.!?۔؟][\])}"'”’]*$/.test(last))) parts.pop();
  while (parts.length > 0 && parts.join(' ').length > max) parts.pop();
  return parts.join(' ');
}

/**
 * Longer text loses its last sentences, in both languages together when they have the same number.
 * @param {string} english
 * @param {string} urdu
 * @param {number} max
 */
export function fitBoth(english, urdu, max) {
  const [en, ur] = [sentencesOf(english), sentencesOf(urdu)];
  const together = en.length === ur.length;
  const length = (/** @type {string[]} */ parts) => parts.join(' ').length;
  while ((length(en) > max && en.length > 1) || (length(ur) > max && ur.length > 1)) {
    if (together) {
      en.pop();
      ur.pop();
    } else if (length(en) > max && en.length > 1) en.pop();
    else ur.pop();
  }
  return { english: en.join(' '), urdu: ur.join(' ') };
}

const LETTERS = {
  english: /[\p{Script=Latin}\p{Script=Greek}\p{Script=Common}\p{Script=Inherited}]/u,
  urdu: /[\p{Script=Arabic}\p{Script=Latin}\p{Script=Greek}\p{Script=Common}\p{Script=Inherited}]/u,
};

/**
 * Removes web addresses and quoted words in another script. Letters of another script inside a word
 * are a fault of
 * the model ("میگوয়েল") and are asked again.
 * @param {string} value
 * @param {'english' | 'urdu'} language
 * @param {boolean} isLastTry A complete foreign word without quotation marks is kept in the last
 *   try.
 */
export function cleanScript(value, language, isLastTry) {
  const known = LETTERS[language];
  const isForeign = (/** @type {string} */ ch) => /\p{L}|\p{M}/u.test(ch) && !known.test(ch);
  const hasForeign = (/** @type {string} */ text) => Array.from(text).some(isForeign);
  const isOnlyForeign = (/** @type {string} */ text) =>
    hasForeign(text) && Array.from(text).every((ch) => isForeign(ch) || !/\p{L}/u.test(ch));
  const text = (language === 'urdu' ? value.replace(/।/g, '۔') : value)
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/[([{"'“‘«][^()[\]{}"'“”‘’«»]{1,80}[)\]}"'”’»]/gu, (part) =>
      isOnlyForeign(part) ? ' ' : part,
    );
  let kept = 0;
  const words = text
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => {
      if (!hasForeign(word)) return true;
      if (!isOnlyForeign(word)) throw new Error('has letters of another script inside a word');
      if (Array.from(word).filter(isForeign).length === 1) return false;
      if (!isLastTry) throw new Error('has a word in another script');
      kept += 1;
      return true;
    });
  if (kept > 3) throw new Error('has too much text in another script');
  // "Offensive weapons" is often translated as "retaliatory weapons".
  return words
    .join(' ')
    .replace(/جوابی(?= ہتھیار)/g, 'جارحانہ')
    .replace(/\s+([.,;:!?۔،؛؟)])/gu, '$1')
    .trim();
}

/**
 * The longest run of equal words, to find copied sentences.
 * @param {string} text
 * @param {string} source
 */
export function longestCopiedRun(text, source) {
  const split = (/** @type {string} */ value) => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const [left, right] = [split(text), split(source)];
  let best = 0;
  let previous = new Uint16Array(right.length + 1);
  for (const word of left) {
    const current = new Uint16Array(right.length + 1);
    for (let j = 0; j < right.length; j += 1) {
      if (word === right[j]) {
        current[j + 1] = previous[j] + 1;
        if (current[j + 1] > best) best = current[j + 1];
      }
    }
    previous = current;
  }
  return best;
}

/** Quotations of five words or more. Shorter ones are names and terms. @param {string} text */
export function countLongQuotes(text) {
  return (text.match(/["“][^"“”]+["”]|(?<!\p{L})[‘'][^‘’']+[’'](?!\p{L})/gu) ?? []).filter(
    (quote) => quote.split(/\s+/).length >= 5,
  ).length;
}
