// Removes numbers that are never deaths: ages, dates, years, durations and arrests.
// Used for the first story of the email (rank.js) and for comparing deaths (writing-deaths.js).
const LOSS_MONTHS_EN =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const LOSS_MONTHS_UR = '(?:جنوری|فروری|مارچ|اپریل|مئی|جون|جولائی|اگست|ستمبر|اکتوبر|نومبر|دسمبر)';
const NON_DEATH_NUMBERS = [
  /\b\d{1,3}\s*[- ]?(?:years?|months?|weeks?|days?)[- ]?old\b/gi,
  /\b(?:aged?|at (?:the )?age(?: of)?)\s+\d{1,3}\b/gi,
  /\b\d{1,3}\s+(?:years?|months?)\s+of\s+age\b/gi,
  // "Boy, 13, killed"
  /(?<=\p{L}),\s*\d{1,3}\s*,(?!\d)/gu,
  /(?<!\d)\d{1,3}\s*(?:سالہ|سال کی عمر|برس کی عمر)/g,
  /(?<!\d)\d{1,3}\s*(?:سال|برس|ماہ)\s+(?:کا|کی|کے)\s+(?=بچ|لڑک|نوجوان|بیٹ|طالب)/g,
  /عمر\s+\d{1,3}\s*(?:سال|برس)/g,
  new RegExp(
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${LOSS_MONTHS_EN}(?:\\s*,?\\s*(?:19|20)\\d\\d)?\\b`,
    'gi',
  ),
  new RegExp(
    `\\b${LOSS_MONTHS_EN}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s*,?\\s*(?:19|20)\\d\\d)?\\b`,
    'gi',
  ),
  /\b(?:19|20)\d\d[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
  new RegExp(`(?<!\\d)\\d{1,2}\\s+${LOSS_MONTHS_UR}(?:\\s+(?:19|20)\\d\\d)?`, 'g'),
  // "A death toll of 2000" is no year.
  /\b(?<!\b(?:toll|deaths)\s)(?:in|since|from|during|after|before|until|by|of|year|born|early|mid-?|late)\s+(?:1[89]|20)\d\d\b/gi,
  /\b(?:1[89]|20)\d\ds\b/gi,
  /(?<!\d)(?:1[89]|20)\d\d\s*(?:میں|کا|کی|کے|کو|سے|تک)/g,
  /سن\s*(?:1[89]|20)\d\d/g,
  /(?<![\d,])\d[\d,]*(?:\s+|-)(?:hours?|days?|weeks?|months?|years?)\b/gi,
  /(?<![\d,])\d[\d,]*\s*(?:گھنٹہ|گھنٹے|گھنٹوں|دن|دنوں|روز|ہفتہ|ہفتے|ہفتوں|ماہ|مہینہ|مہینے|مہینوں|سال|سالوں|برس|برسوں)(?![\p{L}\p{M}])/gu,
  /(?<![\d,])\d[\d,]*(?:\s+|-)(?:arrested|held|detained)\b/gi,
  /(?<![\d,])\d[\d,]*\s*(?:گرفتار|زیر\s*حراست)(?![\p{L}\p{M}])/gu,
];

export const withoutAgesAndDates = (text) =>
  NON_DEATH_NUMBERS.reduce((value, pattern) => value.replace(pattern, ' '), text);
