// Chooses the best groups and stories by publisher count, trust, freshness and news value.
import { sentencesOf } from '../text/check-text.js';

const LOW_PRIORITY_PATTERNS = [
  /\b(?:top|best|worst)\s+\d+\b/i,
  /^\s*\d+\s+(?:things|ways|reasons|facts|tips|tricks|moments|movies|shows|songs|books|photos|pictures|places|gifts|gadgets|highlights|lessons|questions|best|worst|top)\b/i,
  /\b\d+\s+(?:best|worst|top|must-watch|must-read|things to know)\b/i,
  /\b(?:listicle|things to know|year in review|year-in-review|year in pictures|year in photos|year-ender|yearender|year ender|(?:annual|yearly|weekly|monthly)\s+round-?up|year[- ]end\s+(?:review|round-?up|recap|list|highlights|special)|looking back at 20\d\d|best of 20\d\d|worst of 20\d\d|biggest stories of 20\d\d|top stories of 20\d\d|rewind 20\d\d|recap of 20\d\d|highlights of 20\d\d|moments of 20\d\d|most searched|most watched|most read)\b/i,
  /\b(?:horoscope|zodiac|astrology|wordle|connections hints?|crossword|sudoku|trivia|quiz|optical illusion|brain ?teaser|riddle|gift guide|deals? of the day|discount code|fun facts?|in memoriam|(?:astronomy )?(?:picture|photo|image) of the (?:day|week|month))\b/i,
  /(?:ٹاپ|بہترین|بدترین)\s*[\d۰-۹]+/,
  /[\d۰-۹]+\s*(?:بہترین|بدترین|دلچسپ|حیران کن|چیزیں|باتیں|طریقے|وجوہات|لمحات|فلمیں|گانے)/,
  /(?:سال\s*(?:20\d\d|[۲۰][۰-۹]{3})?\s*کی\s*(?:اہم|بڑی|یادگار)\s*(?:جھلکیاں|خبریں|تصاویر)|سالانہ\s*(?:جائزہ|جھلکیاں)|فلیش بیک|الوداع\s*(?:20\d\d|[۲۰][۰-۹]{3}))/,
  /(?:آج کا دن کیسا رہے گا|ستاروں کی چال|ستاروں کا حال|زائچہ|پہیلی|کوئز|دلچسپ معلومات)/,
];

// A picture with a description. "In pictures" and "Image of the day" are not news.
const PICTURE_TITLE =
  /\b(?:apod|(?:picture|photo|photograph|image|video|shot)s? of the (?:day|week|month|year)|(?:in|week in|day in) (?:pictures|photos|images)|photo (?:gallery|essay)|picture gallery|(?:stunning|breathtaking|striking|beautiful|new) (?:image|photo|picture|view)s? (?:of|shows?|captures?|reveals?)|(?:image|photo|photograph|picture|view)s? (?:captures?|features?|depicts?|highlights?)|(?:hubble|webb|jwst|nasa|iss|astronaut|spacecraft)(?:['’]s)?(?: [\w-]+){0,3} (?:captures?|photographs?|snaps?|images?|views?|spots?|peers|gazes?|shows?|looks? (?:at|into)))\b|^\s*(?:photos?|pictures?|images?|gallery)\s*[:|]|(?:آج|دن|ہفتے|ہفتہ) کی (?:بہترین )?(?:تصویر|تصاویر)|تصویری (?:جھلکیاں|جھلک|کہانی|رپورٹ)|تصاویر میں|تصویر میں (?:دیکھا|دکھایا)/i;
const PICTURE_TEXT =
  /^\W*(?:in )?(?:this|the|these) (?:\w+[ -]){0,5}(?:image|photo|photograph|picture|view|mosaic)s?\b|^\W*(?:یہ|اس|ناسا کی|خلا سے لی گئی) (?:[^\s۔]+ ){0,4}(?:تصویر|تصاویر)/i;
// Something new happened, and the picture only shows it.
const PICTURE_EVENT =
  /\b(?:discover\w*|detect\w*|confirm\w*|found|finds?|launch\w*|land(?:s|ed|ing)?|crash\w*|announc\w*|kill\w*|dead|died|deaths?|arrest\w*|fake|leak\w*|bann?ed|award\w*|wins?|won|first(?:-ever)?|evidence|proves?|damage\w*|destr\w+|missing|attack\w*|strikes?|flood\w*|fire|court|police|study|scientists? (?:say|have))\b|دریافت|انکشاف|تصدیق|لانچ|ہلاک|جاں بحق|گرفتار|حملہ|حملے|تباہ|جعلی|پہلی بار|پولیس|عدالت|سیلاب/i;

// Several events in one report. "Police round up suspects" and "Roundup weedkiller" are not one.
const ROUND_UP =
  /\b(?:news|crypto|market|markets|business|tech|technology|sports?|cricket|football|entertainment|showbiz|world|morning|evening|daily|weekly|monthly|annual|yearly)\s+(?:round-?\s?up|wrap(?:-?up)?|digest|recap)\b|\bround-?up\s*(?::|$)|^\s*round-?up\s*[:|–—-]|\bnews in brief\b|(?:خبروں کا (?:خلاصہ|راؤنڈ ?اپ)|نیوز راؤنڈ ?اپ|راؤنڈ ?اپ\s*(?::|$)|مختصر خبریں|اہم خبروں پر ایک نظر)/i;

// What many people did in one year: "Wedding bells ring for Pakistan's showbiz stars in 2026".
const YEAR_LIST =
  /\b(?:weddings?|stars|celebrities|personalities)\b.*\bin 20\d\d\s*$|^\s*(?:سال )?20\d\d میں (?:متعدد|کئی) /i;

const BREAKING_PATTERNS = [
  /^\s*(?:breaking|urgent|just in|live updates?|developing)\s*[:\-—]/i,
  /\b(?:breaking news|just in|live updates?|developing story)\b/i,
  /(?:^\s*(?:فوری|بریکنگ|تازہ ترین)\s*[:\-—]|بریکنگ نیوز|فوری خبر)/,
];

// Somebody comments on an event. "Says" and "announces" are not here, because they often report the
// event itself.
const REACTION_PATTERN =
  /\b(?:condemns?|condemned|denounces?|urges?|calls? (?:for|on|it|the|us|out)|calls?\b.*\b(?:act of war|unacceptable|illegal)|demands?|reacts?|reaction|slams?|critici[sz]es?|blasts? (?:us|trump|government)|welcomes?|praises?|hails?|warns?|defends?|voices?|expresses?|refuses? to (?:support|back|condemn)|(?:can ?not|can['’]?t|won['’]?t) support|closely monitoring|defiant|hits? back|rejects? (?:claims?|allegations?|criticism))\b|(?:مذمت|ردعمل|ردِعمل|رد عمل|مطالبہ|اپیل|خیرمقدم|تشویش|حمایت سے انکار|حمایت نہیں)/i;

const DEVICE =
  /\b(?:phones?|smartphones?|tablets?|smartwatch(?:es)?|earbuds|laptops?|foldables?|iphone|ipad|galaxy [a-z]?\d+\w*|redmi|vivo|oppo|xiaomi|infinix|tecno|realme|oneplus|honor \w*\d+|pixel \d+\w*|poco|itel|motorola|nothing phone|pad (?:fe|pro|air|\d+))\b|(?:اسمارٹ ?فون|موبائل فون|ٹیبلٹ|آئی فون|سام سنگ گلیکسی)/i;
const DEVICE_DETAILS =
  /\b(?:specs?|specifications?|leaks?|leaked|renders?|teas(?:es|ed|er)|launch(?:es|ed)? (?:in|with)|unveils?|price in|prices? and|features?|mah|chipset|battery|camera|megapixel|display|benchmark|geekbench|google play console|certification|colou?r options|hands[- ]on|review)\b|(?:فیچرز|قیمت سامنے|لیک|متعارف)/i;

const DEFAULT_EDITION_MAX_AGE = { '10:00': 18, default: 8 };

// Counts feeds from one publisher as one source.
export function publisherOf(article) {
  return article.publisher || article.source_id;
}

// True for lists, yearly round-ups, horoscopes, puzzles and trivia.
export function isLowPriorityTitle(title) {
  const text = String(title ?? '');
  return isRoundUp(text) || LOW_PRIORITY_PATTERNS.some((pattern) => pattern.test(text));
}

// True for a collection of several events, such as "Crypto News Roundup".
export function isRoundUp(title) {
  const text = String(title ?? '').trim();
  return ROUND_UP.test(text) || YEAR_LIST.test(text);
}

// A person who took their own life. "Suicide bombing" is an attack, and a study about suicide or the
// death of a public person is news.
const SUICIDE =
  /\bsuicide\b(?! (?:bomb\w*|attack\w*|blasts?|vests?|squads?|drones?|mission))|\b(?:takes?|took|ends?|ended) (?:his|her|their|own)(?: own)? li(?:fe|ves)\b|\b(?:dies|died|dead|killed|death|kills)\b.*\bjump(?:s|ed|ing)\b.*\b(?:train|metro|bridge|building|floor|roof|river|canal)|\bjump(?:s|ed|ing) (?:to (?:his|her|their) death|(?:in front of|before|under) .*(?:train|metro))|\b(?:hangs|hanged) (?:him|her)self\b|خودکشی|خود کشی|اپنی جان لے لی|پھندا لگا/i;
const SUICIDE_ATTACK = /خود ?کش (?:حمل|دھماک|بمبار)/;
const PUBLIC_PERSON =
  /\b(?:minister|president|senator|mp|mla|mna|mpa|actor|actress|singer|celebrity|star|footballer|cricketer|champion|author|general|ambassador|mayor|governor|ceo|epstein|rates?|study|survey|report|law|bill|prevention|helpline|assisted|experts?)\b|وزیر|صدر|اداکار|گلوکار|کھلاڑی|کرکٹر|رکن اسمبلی|سینیٹر|شرح|رپورٹ|قانون/i;
export function isPrivateSuicide(title, text = '') {
  const head = String(title ?? '');
  const start = sentencesOf(String(text ?? ''))[0] ?? '';
  if (PUBLIC_PERSON.test(head) || SUICIDE_ATTACK.test(head)) return false;
  return (
    SUICIDE.test(head) ||
    (/\b(?:falls?|fell) to (?:his |her |their )?death\b/i.test(head) && SUICIDE.test(start))
  );
}

// True for a picture with a description and no new event, such as "Image of the day".
// `text` is the summary or short text.
export function isPicturePost(title, text) {
  const [head, body] = [String(title ?? ''), String(text ?? '')];
  if (
    /\b(?:picture|photo|photograph|image)s? of the (?:day|week|month)\b|آج کی (?:بہترین )?(?:تصویر|تصاویر)/i.test(
      `${head} ${body.slice(0, 200)}`,
    )
  )
    return true;
  if (PICTURE_EVENT.test(head)) return false;
  return (
    PICTURE_TITLE.test(head) || (PICTURE_TEXT.test(body) && !PICTURE_EVENT.test(body.slice(0, 300)))
  );
}

// MANY_DEAD deaths or a DISASTER_WORDS: an avalanche, an earthquake, a flood or a crash.
// Years, dates and ages are stripped before counting deaths so "born in 1935 and died" or
// "attack in 2019 that killed two" never counts as many deaths.
const LOSS_MONTHS_EN =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const LOSS_MONTHS_UR = '(?:جنوری|فروری|مارچ|اپریل|مئی|جون|جولائی|اگست|ستمبر|اکتوبر|نومبر|دسمبر)';
const NON_DEATH_NUMBERS = [
  /\b\d{1,3}\s*[- ]?(?:years?|months?|weeks?|days?)[- ]?old\b/gi,
  /\b(?:aged?|at (?:the )?age(?: of)?)\s+\d{1,3}\b/gi,
  /\b\d{1,3}\s+(?:years?|months?)\s+of\s+age\b/gi,
  /(?<!\d)\d{1,3}\s*(?:سالہ|سال کی عمر|برس کی عمر)/g,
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
  /\b(?:in|since|from|during|after|before|until|by|of|year|born|early|mid-?|late)\s+(?:1[89]|20)\d\d\b/gi,
  /\b(?:1[89]|20)\d\ds\b/gi,
  /(?<!\d)(?:1[89]|20)\d\d\s*(?:میں|کا|کی|کے|کو|سے|تک)/g,
  /سن\s*(?:1[89]|20)\d\d/g,
];
const NOT_LOSS_WORD =
  '(?!(?:that|which|who|whom|whose|when|where|while|and|or|but|he|she|it|his|her|its|they|their|was|is|has|had|in|on|at|by|from|for|with|of|to|after|before|during|since|until|as|attack|bombing|blast|crash|quake|earthquake|flood|fire|strike|war|trial|case)\\b)';
const LOSS_COUNTS = [
  new RegExp(
    `(\\d[\\d,]*)\\s+(?:${NOT_LOSS_WORD}[\\p{L}'’-]+\\s+){0,3}?(?:(?:are|were|feared|reported|confirmed|believed|now)\\s+)?(?:dead|killed|die[ds]?|deaths|fatalities|missing|lost their lives)\\b`,
    'giu',
  ),
  /\b(?:kill(?:s|ed|ing)|death toll\D{0,20}?)\s+(?:at least |more than |over |about |nearly |some )?(\d[\d,]*)(?!\s*(?:%|percent|years?|months?|days?|hours?|minutes?|kilomet|km|metres?|meters?|miles?|million dollars|billion|rupees?|rs\b))/giu,
  /(\d[\d,]*)\s+(?:[^\s\d۔]+\s+){0,3}?(?:ہلاک|جاں بحق|جاں\s?بحق|لاپتہ|اموات|جان کی بازی)/gu,
];
const MANY_DEATHS =
  /\b(?:dozens|scores|hundreds|thousands) (?:of people )?(?:\w+ )?(?:dead|killed|feared dead|missing)\b|درجنوں (?:افراد )?(?:ہلاک|جاں بحق|لاپتہ)|سینکڑوں (?:افراد )?(?:ہلاک|جاں بحق)/i;
const DISASTER_WORDS =
  /\b(?:earthquake|quake|tsunami|avalanches?|landslides?|floods?|flooding|cyclone|hurricane|typhoon|tornado|wildfires?|eruption|stampede|plane crash|train (?:crash|collision)|derail\w*|building collapse)\b|زلزل|سونامی|برفانی تود|لینڈ ?سلائیڈ|سیلاب|طوفان|بھگدڑ|طیارہ (?:گر|حادث)|ٹرین (?:حادث|پٹری)|عمارت (?:گر|منہدم)/i;
const NON_EVENT_DISASTER = [
  /\b(?:floods?|flooding|avalanches?|tsunami|landslides?|storms?|waves?)\s+of\b/gi,
  /\blandslide\s+(?:win|victory|election|vote|mandate|defeat)\b/gi,
  /\b(?:political|economic|financial|market|media)\s+(?:earthquake|quake|tsunami|storm|avalanche)\b/gi,
  /\b(?:earthquake|quake|tsunami|avalanches?|landslides?|floods?|flooding|cyclone|hurricane|typhoon|tornado|wildfires?|eruption|storms?)\s+(?:relief|aid|funds?|office|cent(?:er|re)|warnings?|alerts?|watch|forecast|drills?|memorial|anniversary|inquiry|probe|report|rehabilitation|recovery|rebuilding|reconstruction|prevention|protection|mitigation|insurance|plan|policy|committee|authority|agency|victims?|survivors?|affected)\b/gi,
  /(?:سیلاب|زلزلہ|زلزلے|طوفان|برفانی تود)\s+(?:زدگان|متاثرین|ریلیف|امداد|امدادی|انتباہ|وارننگ|فنڈ|بحالی|تعمیر نو)/g,
];
const HARM_WORDS =
  /\b(?:dead|kills?|killed|killing|died|deaths?|fatalities|casualties|missing|traps?|trapped|bur(?:y|ies|ied)|injur(?:e[ds]?|ing|y|ies)|wounded|hurt(?:s|ing)?|swept away|drown(?:s|ed|ing)?|crushed)\b|ہلاک|جاں بحق|لاپتہ|پھنس|دب گئ|زخمی|بہہ گئ|ڈوب/i;
const PAST_LOSS =
  /\b(?:last year|last month|years? ago|months? ago|decades? ago|earlier this year|previous (?:year|floods?|earthquake|disaster)|anniversary|memorial|in (?:19\d\d|20\d\d))\b|گذشتہ سال|پچھلے سال|سال قبل|ماہ قبل|برسی|(?:19|20)\d\d\s*میں/i;
const MANY_DEAD = 10;

function stripPatterns(text, patterns) {
  return patterns.reduce((value, pattern) => value.replace(pattern, ' '), text);
}

// Headline and what_happened sentences for each available language.
function lossPartsOf(story) {
  const contents = [story.content_en, story.content_ur].filter(Boolean);
  if (contents.length === 0) {
    const parts = sentencesOf(String(story.headline ?? ''));
    return [{ headline: parts[0] ?? '', sentences: parts.slice(1) }];
  }
  return contents.map((content) => {
    const headParts = sentencesOf(String(content.headline ?? ''));
    const bodyParts = sentencesOf(String(content.what_happened ?? ''));
    return { headline: headParts[0] ?? '', sentences: [...headParts.slice(1), ...bodyParts] };
  });
}

// True for an event with MANY_DEAD deaths, or a DISASTER_WORDS that killed, trapped or hurt people.
export function isMajorLoss(story) {
  for (const { headline, sentences } of lossPartsOf(story)) {
    const current = [headline, ...sentences].filter((line) => line && !PAST_LOSS.test(line));
    for (const line of current) {
      const cleaned = stripPatterns(line, NON_DEATH_NUMBERS);
      const counts = LOSS_COUNTS.flatMap((pattern) =>
        [...cleaned.matchAll(pattern)].map((match) => Number(match[1].replace(/,/g, ''))),
      );
      if (counts.some((count) => count >= MANY_DEAD && count < 1e7) || MANY_DEATHS.test(cleaned)) {
        return true;
      }
      const eventText = stripPatterns(cleaned, NON_EVENT_DISASTER);
      if (DISASTER_WORDS.test(eventText) && HARM_WORDS.test(eventText)) return true;
    }
    const first = sentences.find((line) => line && !PAST_LOSS.test(line));
    if (
      headline &&
      !PAST_LOSS.test(headline) &&
      first &&
      DISASTER_WORDS.test(stripPatterns(headline, NON_EVENT_DISASTER)) &&
      HARM_WORDS.test(stripPatterns(first, NON_EVENT_DISASTER))
    ) {
      return true;
    }
  }
  return false;
}

// A decision about trade, prices, taxes or rules, such as a ban on imported cars.
const TRADE_OR_POLICY =
  /\b(?:bans?|banned|tariffs?|dut(?:y|ies)|imports?|exports?|trade|polic(?:y|ies)|laws?|bills?|rules?|regulations?|tax(?:es)?|budget|deals?|agreements?|sanctions?|quotas?|prices?|levy|licen[cs]es?|approves?|approved)\b|پابندی|ٹیرف|ڈیوٹی|درآمد|برآمد|تجارت|پالیسی|قانون|ٹیکس|بجٹ|معاہد|قیمت|منظوری/i;

export function isTradeOrPolicy(story) {
  const content = story.content_en ?? story.content_ur;
  return TRADE_OR_POLICY.test(content?.headline ?? story.headline ?? '');
}

// True when a title reports a comment, a demand or a condemnation and not an event.
export function isReactionTitle(title) {
  return REACTION_PATTERN.test(String(title ?? ''));
}

// True for routine news about phones and gadgets: specifications, leaks, launches and prices.
export function isGadgetNews(title) {
  const text = String(title ?? '');
  return DEVICE.test(text) && DEVICE_DETAILS.test(text);
}

// Raises a story that several independent major publishers report. The first one changes nothing.
export function coverageFactor(majorPublishers) {
  return 1 + 0.08 * Math.min(Math.max(majorPublishers - 1, 0), 4);
}

// Counts independent major publishers. Feeds of one publisher count once, and so do copies of one
// agency report.
export function countMajorPublishers(articles) {
  const major = articles.filter((article) => article.is_major);
  const own = new Set(major.filter((article) => !article.agency).map(publisherOf));
  const agencies = new Set(
    major
      .filter((article) => article.agency && !own.has(publisherOf(article)))
      .map((article) => `agency ${article.agency}`),
  );
  return own.size + agencies.size;
}

// Ranks breaking news above normal news, and both well above lists, yearly round-ups and trivia.
export function editorialFactor(title) {
  const text = String(title ?? '');
  if (!text) return 1;
  if (isLowPriorityTitle(text)) return 0.3;
  if (BREAKING_PATTERNS.some((pattern) => pattern.test(text))) return 1.2;
  return 1;
}

// Maximum published age (in hours) for a story or headline in this edition (null/undefined
// importance for headlines). Defaults: 18h for 10:00, 8h otherwise, 24h for importance >= 8.
// A story that was never sent may be older in the sections of `unsent_max_age_hours` (sport and
// entertainment: 16h), because there is less news there.
export function maxPublishedAgeHours(
  slot,
  importance,
  settings = {},
  { category = null, wasSent = true } = {},
) {
  const limits = settings?.edition_max_age_hours ?? DEFAULT_EDITION_MAX_AGE;
  let base = Number(limits.default ?? 8);
  if (slot && limits[slot] != null) base = Number(limits[slot]);
  const unsentAge = settings?.unsent_max_age_hours?.[category];
  if (!wasSent && unsentAge != null) base = Math.max(base, Number(unsentAge));
  const majorImportance = Number(settings?.major_story_min_importance ?? 8);
  const majorAge = Number(settings?.major_story_max_age_hours ?? 24);
  if (importance != null && importance >= majorImportance) return Math.max(base, majorAge);
  return base;
}

export function publishedMsOf(item) {
  if (typeof item?.published_ms === 'number' && Number.isFinite(item.published_ms))
    return item.published_ms;
  if (item?.published_at) {
    const parsed = Date.parse(item.published_at);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

// True when an item's published time is within the configured freshness window.
export function isFreshEnough(
  publishedMs,
  { nowMs, slot = null, importance = null, settings = {}, category = null, wasSent = true },
) {
  if (publishedMs === null || !Number.isFinite(publishedMs)) return false;
  const ageHours = Math.max(0, (nowMs - publishedMs) / 3600000);
  return ageHours <= maxPublishedAgeHours(slot, importance, settings, { category, wasSent });
}

function storyHeadlineOf(story) {
  return (
    story?.headline ??
    story?.en?.headline ??
    story?.content_en?.headline ??
    story?.ur?.headline ??
    story?.content_ur?.headline ??
    ''
  );
}

// More independent publishers, trusted sources, fresh news and breaking news score higher.
// Lists, yearly round-ups and trivia score lower.
export function scoreGroup(group, nowMs, categoryWeights) {
  const sourceCount = new Set(group.map(publisherOf)).size;
  const trust = Math.max(...group.map((article) => article.trust_weight));
  const newest = Math.max(...group.map((article) => article.published_ms));
  const ageHours = Math.max(0, (nowMs - newest) / 3600000);
  const category = categoryWeights[group[0].category_hint] ?? 1;
  const quality = Math.max(...group.map((article) => editorialFactor(article.title)));
  return (1 + 0.6 * Math.log2(sourceCount)) * trust * category * quality * 0.5 ** (ageHours / 18);
}

// Keeps the best groups. Each region first gets a fair share, then the best of the rest fill up.
export function rankGroups(groups, { nowMs, limit, minPerRegion, categoryWeights }) {
  const scored = groups
    .map((group) => ({ group, score: scoreGroup(group, nowMs, categoryWeights) }))
    .sort((a, b) => b.score - a.score || a.group[0].id - b.group[0].id);
  const perRegion = {};
  const guaranteed = scored.filter(({ group }) => {
    perRegion[group[0].region] = (perRegion[group[0].region] ?? 0) + 1;
    return perRegion[group[0].region] <= minPerRegion;
  });
  const chosen = new Set(
    [...guaranteed, ...scored.filter((item) => !guaranteed.includes(item))].slice(0, limit),
  );
  return scored.filter((item) => chosen.has(item)).map((item) => item.group);
}

// Gentle editorial adjustment for stories that already have an importance score,
// so a title pattern can break ties without letting a weak story beat a major one.
function storyEditorialFactor(title) {
  const text = String(title ?? '');
  if (!text) return 1;
  if (isLowPriorityTitle(text)) return 0.85;
  if (BREAKING_PATTERNS.some((pattern) => pattern.test(text))) return 1.05;
  return 1;
}

// Combines importance, age and a bounded editorial adjustment when ordering stories for an
// edition.
export function scoreStory(story, nowMs = null) {
  const quality = storyEditorialFactor(storyHeadlineOf(story));
  const publishedMs = publishedMsOf(story);
  if (nowMs === null || publishedMs === null) return story.importance * quality;
  const ageHours = Math.max(0, (nowMs - publishedMs) / 3600000);
  return story.importance * quality * 0.5 ** (ageHours / 24);
}
