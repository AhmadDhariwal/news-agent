// Checks and cleans the text that Gemini wrote. A small fault is repaired, a serious one is refused
// with a reason.
import { toAsciiDigits } from '../matching/dedupe.js';

// How a refusal begins when one text tells two events that no source connects.
// The second try then gets fewer reports.
export const MIXED_EVENTS = 'the story mixes two events';

const SCALES = {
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
};
const SMALL_NUMBERS = {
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
};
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

const UNITS = {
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
  ڈیڑھ: 1.5,
  ڈھائی: 2.5,
  اڑھائی: 2.5,
};
// "a million" and "half a billion": only in front of a scale word.
const BEFORE_SCALE = { a: 1, an: 1, half: 0.5 };
const AND = new Set(['and', 'اور']);

// The numbers in a text, each with the value it has together with its scale word or next number.
function readNumbers(text) {
  const plainText = toAsciiDigits(text)
    .toLowerCase()
    .replace(/(?<=\d)[,٬](?=\d)/g, '')
    .replace(/٫/g, '.')
    .replace(/(\d)([a-z])/g, '$1 $2');
  const tokens = [...plainText.matchAll(/\d+(?:\.\d+)?|\p{L}+/gu)];
  const words = tokens.map(([word]) => word);
  // Only spaces stand in front of a word: "10 ہزار، 5 لاکھ" are two amounts.
  const isDirect = (index) => {
    const before = tokens[index - 1];
    return !plainText.slice(before.index + before[0].length, tokens[index].index).trim();
  };
  const found = [];
  const parts = [];
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const start = i;
    const isDigits = /^\d/.test(word);
    let value;
    if (isDigits) {
      value = Number(word);
    } else {
      value = SMALL_NUMBERS[word] ?? UNITS[word];
      if (word === 'half' && words[i + 1] === 'a') i += 1;
      const scaleWord = words[i + 1] ?? '';
      if (value === undefined && scaleWord.length > 2 && SCALES[scaleWord]) {
        value = BEFORE_SCALE[word];
      }
      // "ساڑھے تین" is 3.5.
      if (word === 'ساڑھے') {
        const next = UNITS[words[i + 1]] ?? SMALL_NUMBERS[words[i + 1]] ?? Number(words[i + 1]);
        if (next >= 1) {
          value = next + 0.5;
          i += 1;
        }
      }
    }
    if (value === undefined) continue;
    if (SMALL_NUMBERS[word] >= 20 && UNITS[words[i + 1]]) {
      value += UNITS[words[i + 1]];
      i += 1;
    }
    // "forty-six point eight" and "چھیالیس اعشاریہ آٹھ"
    let decimal;
    if (POINTS.has(words[i + 1])) {
      const afterPoint = words[i + 2];
      if (UNITS[afterPoint] !== undefined) {
        decimal = UNITS[afterPoint];
      } else if (/^\d$/.test(afterPoint ?? '')) {
        decimal = Number(afterPoint);
      }
    }
    if (decimal !== undefined) {
      value += decimal / 10;
      i += 2;
    }
    found.push(value);
    const plain = value;
    let end = i + 1;
    for (; SCALES[words[end]]; end += 1) {
      value *= SCALES[words[end]];
      found.push(value);
    }
    parts.push({ value, plain, start, end, values: [value], isDigits });
  }
  // "6 ہزار 532 ارب" is one amount: 6,532 billion.
  for (let index = 0; index + 1 < parts.length; index += 1) {
    const [part, next] = [parts[index], parts[index + 1]];
    const isThousand =
      part.end - part.start === 2 && ['ہزار', 'thousand'].includes(words[part.end - 1]);
    const scale = next.value / next.plain;
    if (!isThousand || next.start !== part.end || next.plain >= 1000 || scale < 1e5) continue;
    if (!isDirect(next.start)) continue;
    const plain = part.value + next.plain;
    const value = plain * scale;
    found.push(value);
    parts.splice(index, 2, {
      value,
      plain,
      start: part.start,
      end: next.end,
      values: [value],
      isDigits: part.isDigits || next.isDigits,
    });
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
  // "one hundred and twenty" is 120, and "1 کھرب 22 ارب 69 کروڑ" is one amount of three parts.
  for (let first = 0; first < parts.length; first += 1) {
    let last = first;
    let total = parts[first].value;
    while (parts[last + 1]) {
      const [part, next] = [parts[last], parts[last + 1]];
      const hasScale = part.end - part.start > 1 && part.value >= 100;
      const isBeside =
        next.start === part.end || (next.start === part.end + 1 && AND.has(words[part.end]));
      if (!hasScale || !isBeside || next.value >= part.value) break;
      total += next.value;
      last += 1;
    }
    if (last > first) {
      found.push(total);
      for (const part of parts.slice(first, last + 1)) part.values.push(total);
      first = last;
    }
  }
  return { found, parts };
}

// All numbers in a text, with and without the scale word behind them
// ("1.7 trillion" gives 1.7 and 1700000000000).
export const numbersIn = (text) => readNumbers(text).found;

// Numbers of 10 or more that the source does not have (known is the source's numbers).
// Another scale or normal rounding is accepted. An amount in two parts counts as one:
// "22 ارب 69 کروڑ" is 22.69 billion.
export function inventedNumbers(text, known) {
  const isKnown = (value) =>
    known.some((other) =>
      [1, 1e2, 1e3, 1e5, 1e6, 1e7, 1e9, 1e12].some(
        (scale) =>
          Math.abs(value - other * scale) <= value * 0.02 ||
          Math.abs(value * scale - other) <= other * 0.02,
      ),
    );
  const invented = readNumbers(text)
    .parts.filter(
      ({ value, plain, values }) => value >= 10 && ![plain, ...values].some((one) => isKnown(one)),
    )
    .map(({ value }) => value);
  return [...new Set(invented)];
}

// Numbers in digits that the other text does not have, in digits or words, for each side.
// A number word alone proves nothing: "انیس" is 19 and the name Anis.
export function numbersOnOneSide(left, right) {
  const [a, b] = [readNumbers(left).parts, readNumbers(right).parts];
  const missing = (own, other) => {
    const known = other.flatMap(({ values }) => values);
    const only = own
      .filter(
        ({ values, isDigits }) =>
          isDigits && !values.some((one) => known.some((two) => Math.abs(one - two) <= two * 0.02)),
      )
      .map(({ value }) => value);
    return [...new Set(only)];
  };
  return [missing(a, b), missing(b, a)];
}

export const unequalNumbers = (left, right) => [...new Set(numbersOnOneSide(left, right).flat())];

export function sentencesOf(text) {
  return text
    .split(
      /(?<=[۔؟!?])\s+|(?<=[a-z0-9)”"'%]\.["”’)]?)(?<!\b(?:Mr|Mrs|Ms|Dr|Gen|Lt|Col|Maj|Capt|Sen|Rep|Gov|Prof|St|No|Rs|vs)\.)\s+(?=[A-Z“"‘'\d])/u,
    )
    .map((part) => part.trim())
    .filter(Boolean);
}

// Keeps only complete sentences, at most max characters.
// A text that was cut in the middle loses its last part.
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

// Longer text loses its last sentences, in both languages together when counts match.
export function fitBoth(english, urdu, max) {
  const [en, ur] = [sentencesOf(english), sentencesOf(urdu)];
  const together = en.length === ur.length;
  const length = (parts) => parts.join(' ').length;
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

const MIXED_WORD =
  /\p{Script=Arabic}\p{M}*(?=\p{Script=Latin})\p{L}|\p{Script=Latin}\p{M}*(?=\p{Script=Arabic})\p{L}/u;

// Removes web addresses and quoted words in another script. Letters of another script inside a
// word are a model fault ("میگوয়েল") and are asked again. On the last try, up to three unquoted
// complete foreign words are kept.
export function cleanScript(value, language, isLastTry) {
  const known = LETTERS[language];
  const isForeign = (ch) => /\p{L}|\p{M}/u.test(ch) && !known.test(ch);
  const hasForeign = (text) => Array.from(text).some(isForeign);
  const isOnlyForeign = (text) =>
    hasForeign(text) && Array.from(text).every((ch) => isForeign(ch) || !/\p{L}/u.test(ch));
  // "گüler": also wrong in the last try.
  if (language === 'urdu' && MIXED_WORD.test(value.replace(/https?:\/\/\S+|www\.\S+/gi, ' ')))
    throw new Error('has Latin letters inside an Urdu word');
  let text = value;
  if (language === 'urdu') text = value.replace(/।/g, '۔');
  text = text
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/[([{"'“‘«][^()[\]{}"'“”‘’«»]{1,80}[)\]}"'”’»]/gu, (part) => {
      if (isOnlyForeign(part)) return ' ';
      return part;
    });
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

// The longest run of equal words, to find copied sentences.
export function longestCopiedRun(text, source) {
  const split = (value) => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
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

// Quotations of five words or more. Shorter ones are names and terms.
export function countLongQuotes(text) {
  return (text.match(/["“][^"“”]+["”]|(?<!\p{L})[‘'][^‘’']+[’'](?!\p{L})/gu) ?? []).filter(
    (quote) => quote.split(/\s+/).length >= 5,
  ).length;
}

const COUNT = '(\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|sixteen|twenty)';
const LISTED = new RegExp(
  `((?:[^,.;]+,\\s*)*[^,.;]+?),?\\s+and\\s+${COUNT}\\s+other\\s+(\\p{L}+?)s?\\b`,
  'iu',
);

// "Three teams and seven other teams" cannot play in an eight-team event. Only a clear case is
// found: a total and its parts with the same word. Returns the reason, or null.
export function numbersDoNotFit({ headline, what_happened }) {
  const text = `${headline}. ${what_happened}`;
  for (const sentence of [headline, ...sentencesOf(what_happened)]) {
    const [, list, others, noun] = LISTED.exec(sentence) ?? [];
    if (!noun) continue;
    const total = new RegExp(
      `\\b${COUNT}[- ]${noun}\\b(?!s)|\\b(?:of|with|between|among|for) ${COUNT} ${noun}s\\b`,
      'i',
    ).exec(text);
    if (!total) continue;
    const [all] = numbersIn(total[1] ?? total[2]);
    const [rest] = numbersIn(others);
    // "Three teams and seven others", or the names "Pakistan, New Zealand, Bangladesh and seven".
    const counted = new RegExp(`\\b${COUNT}\\s+${noun}s?$`, 'i').exec(list.trim());
    const items = list.split(',').filter((item) => !/^\s*(?:On|In|At|After|Before)\b/.test(item));
    const named = counted ? numbersIn(counted[1])[0] : Math.max(1, items.length);
    if (named + rest > all) {
      return `the numbers do not fit together: ${named} and ${rest} other ${noun}s are more than ${all}`;
    }
  }
  return null;
}
