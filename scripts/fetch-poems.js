// Copies verified public-domain Ghalib couplets and Iqbal poems from Urdu Wikisource into
// config/poems.json.
// The words are never changed or completed from memory. Pages with footnotes or wiki markup are
// left out.
import { writeFile } from 'node:fs/promises';
import { ROOT } from './lib/env.js';
import { USER_AGENT } from './lib/feed-check.js';

const GHALIB_BOOK = 'دیوان غالب/غزلیات/';
const GHALIB_PAGES = [
  'ردیف الف/ردیف الف غزل 1 تا 15',
  'ردیف الف/ردیف الف غزل 16 تا 30',
  'ردیف الف/ردیف الف غزل 31 تا 45',
  'ردیف الف/ردیف الف غزل 46 تا 60',
  'ردیف د تا ز',
  'ردیف ل تا م',
  'ردیف ن',
  'ردیف و',
  'ردیف ے',
].map((name) => GHALIB_BOOK + name);
const GHALIB_PER_PAGE = 6;

const IQBAL_PAGES = [
  'شبِ معراج',
  'ترے شیشے میں مے باقی نہیں ہے',
  'دِلوں کو مرکزِ مہر و وفا کر',
  'جوانوں کو مری آہِ سَحر دے',
  'تری دنیا جہانِ مُرغ و ماہی',
  'کرم تیرا کہ بے جوہر نہیں مَیں',
  'وہی اصلِ مکان و لامکاں ہے',
  'کبھی آوارہ و بے خانماں عشق',
  'کبھی تنہائیِ کوہ و دمن عشق',
  'عطا اسلاف کا جذبِ دُروں کر',
  'یہ نکتہ میں نے سیکھا بُوالحسن سے',
  'خرد واقف نہیں ہے نیک و بد سے',
  'خدائی اہتمامِ خشک و تر ہے',
  'یہی آدم ہے سُلطاں بحر و بَر کا',
  'رہ و رسمِ حرم نا محرمانہ',
  'ظلامِ بحر میں کھو کر سنبھل جا',
  'مکانی ہُوں کہ آزادِ مکاں ہُوں',
  'خودی کی خلوتوں میں گُم رہا مَیں',
  'پریشاں کاروبارِ آشنائی',
  'یقیں، مثلِ خلیل آتش نشینی',
  'عرب کے سوز میں سازِ عجم ہے',
  'کوئی دیکھے تو میری نَے نوازی',
  'فلسفی',
  'مشرق میں اصول دین بن جاتے ہیں',
  'کارخانے کا ہے مالک مَردکِ ناکردہ کار',
];

const CLEAN_LINE = /^[\u0600-\u06ff\u200c\u200d\s،؛؟!:'‘’“”"().-]{10,95}$/;

/** @param {string[]} titles */
async function fetchPages(titles) {
  const response = await fetch('https://ur.wikisource.org/w/api.php', {
    method: 'POST',
    headers: { 'user-agent': USER_AGENT, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      action: 'query',
      prop: 'revisions',
      rvprop: 'content|ids',
      rvslots: 'main',
      format: 'json',
      formatversion: '2',
      titles: titles.join('|'),
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Wikisource returned ${response.status}`);
  return (await response.json()).query.pages;
}

const poems = [];

for (const page of await fetchPages(GHALIB_PAGES)) {
  if (page.missing) throw new Error(`Page not found: ${page.title}`);
  const revision = page.revisions[0];
  const sections = revision.slots.main.content.split(/^==\s*([\d۰-۹]+)\s*\.?\s*==\s*$/m);
  let taken = 0;
  for (let i = 1; i + 1 < sections.length && taken < GHALIB_PER_PAGE; i += 2) {
    const couplet = sections[i + 1].trim().split(/\n\s*\n/)[0];
    const lines = couplet.split(/<br\s*\/?>/i).map((/** @type {string} */ line) => line.trim());
    const isClean =
      lines.length === 2 && lines.every((/** @type {string} */ line) => CLEAN_LINE.test(line));
    if (!isClean) continue;
    poems.push({
      poet: 'مرزا اسد اللہ خان غالب',
      title: `غزل ${sections[i]}`,
      body: lines.join('\n'),
      language: 'ur',
      source_url: `https://ur.wikisource.org/w/index.php?oldid=${revision.revid}`,
    });
    taken += 1;
  }
  console.log(`${page.title}: ${taken}`);
}

const iqbalPages = await fetchPages(IQBAL_PAGES);
let iqbalCount = 0;
for (const title of IQBAL_PAGES) {
  const page = iqbalPages.find((/** @type {any} */ item) => item.title === title);
  if (!page || page.missing) throw new Error(`Iqbal page not found: ${title}`);
  const revision = page.revisions[0];
  const content = revision.slots.main.content;
  if (!/\{\{PD-/.test(content)) throw new Error(`No public-domain tag on ${title}`);
  const match = /<poem[^>]*>([\s\S]*?)<\/poem>/i.exec(content);
  if (!match || /[\[\]{}|<>]/.test(match[1])) throw new Error(`Markup inside poem on ${title}`);
  const lines = match[1]
    .trim()
    .split(/\r?\n/)
    .map((/** @type {string} */ line) => line.trim())
    .filter(Boolean);
  if (
    ![2, 4].includes(lines.length) ||
    !lines.every((/** @type {string} */ line) => CLEAN_LINE.test(line))
  ) {
    throw new Error(`Unexpected poem format on ${title}`);
  }
  poems.push({
    poet: 'علامہ محمد اقبال',
    title: page.title,
    body: lines.join('\n'),
    language: 'ur',
    source_url: `https://ur.wikisource.org/w/index.php?oldid=${revision.revid}`,
  });
  iqbalCount += 1;
}
console.log(`Allama Iqbal: ${iqbalCount}`);

if (poems.length < 30 || iqbalCount < 20)
  throw new Error(`Too few poems passed checks (${poems.length} total, ${iqbalCount} Iqbal)`);
await writeFile(
  `${ROOT}config/poems.json`,
  `[\n${poems.map((poem) => `  ${JSON.stringify(poem)}`).join(',\n')}\n]\n`,
);
console.log(`Saved ${poems.length} poems to config/poems.json`);
