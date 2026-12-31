// Removes photo captions, photo credits and leftovers of feed HTML from a publisher's summary.
// Many feeds put them in front of the news without a space: "—فائل فوٹوکراچی میں ...".

const PHOTO_UR =
  '(?:(?:فائل|علامتی|خصوصی)\\s*(?:فوٹوز?(?=[\\s۔،]|$)|فوٹو|تصویر|تصاویر)|فوٹوز(?=\\s)|فوٹو|تصویر|تصاویر|اسکرین گریب)';
const CREDITS_UR =
  '(?:غیر ?ملکی میڈیا|بین الاقوامی میڈیا|سوشل میڈیا|عرب میڈیا|بھارتی میڈیا|برطانوی میڈیا|امریکی میڈیا|فائل|اسکرین گریب|رپورٹر|بی بی سی|اے ایف پی|اے پی پی|اے پی|رائٹرز|آئی ایس پی آر|پی آئی ڈی|پی سی بی|آئی سی سی|جیو نیوز|انسٹاگرام|فیس بک|ٹوئٹر|یوٹیوب|ایکس)';
// "تصویر سوشل میڈیا پر شیئر کی" is a sentence about a picture, not a credit.
const NOT_A_SENTENCE = '(?!\\s*(?:پر|میں|کے|کی|کا|نے|سے|کو|ہے)(?=\\s))';
// A caption such as "صدر زرداری" may stand before the dash.
const START_UR = '^\\s*(?:[^۔]{0,90}?[—–ـ-]+\\s*|[^۔]{0,40}۔\\s*|کولاج\\s*)?';
const CREDIT_UR = new RegExp(
  `${START_UR}${PHOTO_UR}\\s*(?:(?:[:،/]|بشکریہ|\\s)\\s*)*${CREDITS_UR}${NOT_A_SENTENCE}[\\s۔،]*`,
  'u',
);
const FILE_PHOTO_UR = new RegExp(
  `${START_UR}(?:(?:فائل|علامتی|خصوصی)\\s*(?:فوٹوز(?=[\\s۔،])|فوٹو|تصویر|تصاویر))[\\s۔،:]*`,
  'u',
);
// An unknown name after "بشکریہ" cannot be told from the news, so the first sentence goes.
const OTHER_CREDIT_UR = new RegExp(`${START_UR}${PHOTO_UR}\\s*(?::|بشکریہ)[^۔]*(?:۔\\s*|$)`, 'u');

const CREDITS_EN =
  "(?:Reuters|AFP|APP|AP|INP|PPI|PID|PMO|PCB|PSL|ECB|ICC|ISPR|NASA|BBC|File|Online|Social media|Screengrab|Facebook|Instagram|YouTube|Twitter|X(?=[/@]|\\s?@)|Radio Pakistan|The News|Geo\\.tv|Geo News|The President[’']s Office|Canva|Unsplash|Freepik|Pexels)";
const MORE_CREDITS_EN = `(?:\\s*/+\\s*(?:${CREDITS_EN}|PPP Media Cell|Bilawal ?[Hh]ouse)|\\s+via\\s+${CREDITS_EN}|\\s?/?\\s?@\\w+(?!\\w)(?:\\s+[a-z][^.]*\\.)?)*`;
// After an account name the first words of the news cannot be told apart, so that sentence goes.
// "People wait at a station. — Reuters/FileTalks begin": the caption, the dash and the credit.
const CREDIT_EN = new RegExp(
  `^.{0,420}?[—–]\\s*${CREDITS_EN}${MORE_CREDITS_EN}(?!\\s+[a-z])\\s*`,
  'u',
);

const CAPTION_SENTENCE =
  /\b(?:in|on) this (?:[\w.,-]+ ){0,4}(?:illustration|image|photo|photograph|picture|handout|still|screengrab|combination)\b|^\W*(?:(?:an?|the|this) )?(?:(?:undated|file|representational|illustrative|handout|general) )*(?:image|photo|photograph|picture|view) (?:shows?|showing|of|depict\w+|from)\b|\b(?:image|photo|picture)s? (?:courtesy|credit)\b|^\W*(?:photo|image|picture|credit)s?\s*(?::|by\b)|(?:تصویر|تصاویر|فوٹو)\s*(?::\s*)?بشکریہ|بشکریہ\s*:/i;

// Feeds also lose the space between two sentences: "says FO.India urged" and "گرائے ہیں۔سعودی".
const separate = (text) =>
  text
    .replace(/۔(?=[^\s۔"”’)])/gu, '۔ ')
    .replace(/(?<=\p{L}{2}|\d|[)”"])\.(?=[“"]?\p{Lu}[\p{L}\d]*[\s’'-])/gu, '. ')
    .replace(/(?<=[a-z]{3}|\p{Lu}{2}|\b20\d\d)\.(?=\d)/gu, '. ');

export function withoutCaptions(value) {
  let text = String(value ?? '')
    .replace(/\s*<\/?[a-z]*(?:\.{3}|…)\s*$/i, '')
    .replace(/[([](?:فائل )?(?:فوٹو|تصویر|photo|image|file photo)[^()[\]]{0,60}[)\]]/giu, ' ')
    .trim();
  const credit = [CREDIT_UR, FILE_PHOTO_UR, OTHER_CREDIT_UR, CREDIT_EN].find((pattern) =>
    pattern.test(text),
  );
  if (credit) text = text.replace(credit, '');
  return separate(text)
    .split(/(?<=[.!?۔؟]["”’)]?)\s+/u)
    .filter((sentence) => !CAPTION_SENTENCE.test(sentence))
    .join(' ')
    .trim();
}
