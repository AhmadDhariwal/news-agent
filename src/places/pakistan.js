// Names that show a text is about Pakistan: its places, and its leaders, parties and institutions.
// The names are used for articles of Pakistani websites and for our own texts, so "PTI" is the
// party and not the Indian agency.
import { countriesIn } from './countries.js';
import { normalizeTitle } from '../text/normalize.js';

// Capitals count: "NAB" is an institution, "police nab two" is not.
const PAKISTANI_EN = new RegExp(
  [
    // Leaders
    '\\b(?:Shehbaz|(?:PM )?Shahbaz Sharif|PM Shahbaz|Nawaz|CM Maryam|Zardari|Bilawal|Bhutto|Imran Khan|Bushra Bibi|Munir|Ishaq Dar|(?:FM|DPM) Dar|Khawaja Asif|Naqvi|Ahsan Iqbal|Aurangzeb|Tarar|Ayaz Sadiq|Fazl(?:ur)? ?Rehman|Barrister Gohar|Gandapur|Sohail Afridi|Murad Ali Shah|Bugti)\\b',
    '^Dar (?!es )',
    // Parties
    '\\b(?:PTI|PML|PMLN|PPP|MQM|JUI|ANP|TLP|Tehreek-e-Insaf)\\b',
    "(?<!Bangladesh(?:i|['’]s)? )Jamaat-e-Islami\\b",
    // Institutions
    '\\b(?:CDF|COAS|CJCSC|CJP|ISPR|ISI|GHQ|NAB|FIA|FBR|SBP|SECP|PTA|PEMRA|NEPRA|OGRA|NADRA|NDMA|PIA|PCB|ECP|PSX|FO|NCCIA|PSL|HEC|WAPDA|NHA|NDU|BISP)\\b',
    '^Foreign Office\\b',
    // A Pakistani website writes only "PM" for its own prime minister, and "PM Modi" or "PM of
    // Japan" for others.
    "^(?:PM|Army chief)(?:['’]s)?(?:, | (?!of )[a-z])",
  ].join('|'),
);

const PAKISTANI_UR = new RegExp(
  `(?<!\\p{L})(?:${[
    'شہباز',
    'نواز شریف',
    'مریم نواز',
    'زرداری',
    'بلاول',
    'بھٹو',
    'عمران خان',
    'بشری بی بی',
    'عاصم منیر',
    'فیلڈ مارشل',
    'صدر مملکت',
    'اسحاق ڈار',
    'خواجہ آصف',
    'محسن نقوی',
    'احسن اقبال',
    'محمد اورنگزیب',
    'تارڑ',
    'ایاز صادق',
    'فضل الرحم[اٰ]?ن',
    'بیرسٹر گوہر',
    'گنڈا ?پور',
    'سہیل آفریدی',
    'مراد علی شاہ',
    'سرفراز بگٹی',
    'پی ٹی آئی',
    'تحریک انصاف',
    'مسلم لیگ',
    'ن لیگ',
    'پیپلز ?پارٹی',
    'ایم کیو ایم',
    'جے یو آئی',
    'اے این پی',
    'ٹی ایل پی',
    '(?<!بنگلہ دیش (?:کی )?)جماعت اسلامی',
    'پاک (?:فوج|آرمی|فضائیہ|بحریہ)',
    'آئی ایس پی آر',
    'آئی ایس آئی',
    'نیب',
    'ایف آئی اے',
    'ایف بی آر',
    'اسٹیٹ بینک',
    'پی سی بی',
    'پی آئی اے',
    'نادرا',
    'پیمرا',
    'نیپرا',
    'اوگرا',
    'این سی سی آئی اے',
    'پی ایس ایل',
    'ایچ ای سی',
    'واپڈا',
    'پی ڈی ایم اے',
    'این ڈی ایم اے',
    'ترجمان دفتر خارجہ',
    '^(?:دفتر خارجہ|(?:وزیر ?اعظم|آرمی چیف) (?:کا|کی|کے|نے|سے|آج|اور))',
  ].join('|')})(?!\\p{L})`,
  'u',
);

/**
 * True when a title names a Pakistani leader, party or institution, in English or Urdu.
 * @param {string} title
 */
export const namesPakistani = (title) =>
  PAKISTANI_EN.test(title.trim()) || PAKISTANI_UR.test(normalizeTitle(title));

// Provinces, regions and cities. Punjab, Kashmir and Hyderabad are also in India, so a text that
// names India decides for itself.
const CITIES_EN = (
  'Balochistan,Sindh,Khyber Pakhtunkhwa,Khyber,Gilgit,Baltistan,Skardu,Hunza,Azad Kashmir,Azad Jammu,AJK,Muzaffarabad,Rawalakot,Mirpur,Karachi,Lahore,Rawalpindi,Pindi,Faisalabad,Multan,Peshawar,Quetta,Gujranwala,Sialkot,Sargodha,' +
  'Bahawalpur,Bahawalnagar,Sukkur,Larkana,Sheikhupura,Rahim Yar Khan,Jhang,Dera Ghazi Khan,DG Khan,Dera Ismail Khan,DI Khan,Gujrat,Sahiwal,Okara,Kasur,Wah Cantt,Taxila,Attock,Chakwal,Jhelum,Mianwali,Khushab,Bhakkar,Layyah,Muzaffargarh,Rajanpur,Lodhran,' +
  'Vehari,Khanewal,Pakpattan,Toba Tek Singh,Chiniot,Hafizabad,Narowal,Mandi Bahauddin,Murree,Mardan,Swabi,Swat,Mingora,Buner,Shangla,Dir,Chitral,Nowshera,Charsadda,Kohat,Hangu,Bannu,Lakki Marwat,Tank,Karak,Abbottabad,Mansehra,Haripur,Kohistan,Battagram,' +
  'Waziristan,Kurram,Parachinar,Orakzai,Mohmand,Bajaur,Landi Kotal,Torkham,Chaman,Gwadar,Turbat,Panjgur,Kech,Khuzdar,Kalat,Mastung,Noshki,Nushki,Chagai,Sibi,Ziarat,Zhob,Loralai,Pishin,Dera Bugti,Kohlu,Lasbela,Hub,Nasirabad,Jaffarabad,' +
  'Jacobabad,Shikarpur,Khairpur,Ghotki,Dadu,Jamshoro,Thatta,Badin,Tharparkar,Thar,Mirpurkhas,Umerkot,Sanghar,Nawabshah,Naushahro Feroze,Kashmore,Tando Allahyar,Tarbela,Mangla'
).split(',');
const CITIES_UR = (
  'بلوچستان,سندھ,خیبر پختونخوا,خیبرپختونخوا,خیبر,گلگت,بلتستان,اسکردو,ہنزہ,آزاد کشمیر,آزاد جموں,مظفرآباد,مظفر آباد,راولاکوٹ,میرپور,کراچی,لاہور,راولپنڈی,پنڈی,فیصل آباد,ملتان,پشاور,کوئٹہ,گوجرانوالہ,سیالکوٹ,سرگودھا,' +
  'بہاولپور,بہاولنگر,سکھر,لاڑکانہ,شیخوپورہ,رحیم یار خان,جھنگ,ڈیرہ غازی خان,ڈی جی خان,ڈیرہ اسماعیل خان,ڈی آئی خان,گجرات,ساہیوال,اوکاڑہ,قصور,واہ کینٹ,ٹیکسلا,اٹک,چکوال,جہلم,میانوالی,خوشاب,بھکر,لیہ,مظفرگڑھ,مظفر گڑھ,راجن پور,لودھراں,' +
  'وہاڑی,خانیوال,پاکپتن,ٹوبہ ٹیک سنگھ,چنیوٹ,حافظ آباد,نارووال,منڈی بہاالدین,مری,مردان,صوابی,سوات,مینگورہ,بونیر,شانگلہ,دیر بالا,دیر پائین,لوئر دیر,اپر دیر,چترال,نوشہرہ,چارسدہ,کوہاٹ,ہنگو,بنوں,لکی مروت,ٹانک,کرک,ایبٹ آباد,مانسہرہ,ہری پور,کوہستان,بٹگرام,' +
  'وزیرستان,کرم ایجنسی,ضلع کرم,پاراچنار,اورکزئی,مہمند,باجوڑ,لنڈی کوتل,طورخم,چمن,گوادر,تربت,پنجگور,خضدار,قلات,مستونگ,نوشکی,چاغی,سبی,زیارت,ژوب,لورالائی,پشین,ڈیرہ بگٹی,کوہلو,لسبیلہ,حب,نصیرآباد,جعفرآباد,' +
  'جیکب آباد,شکارپور,خیرپور,گھوٹکی,دادو,جامشورو,ٹھٹھہ,بدین,تھرپارکر,تھر,میرپورخاص,عمرکوٹ,سانگھڑ,نوابشاہ,کشمور,ٹنڈو الہ یار,تربیلا,منگلا'
).split(',');
// These are also normal words: "قصور" is guilt, "مری" is "died", "Tank" is a vehicle. They count
// only as the place of a story.
const ALSO_WORDS = new Set([
  'Khyber',
  'Tank',
  'Hub',
  'Dir',
  'Thar',
  'Mirpur',
  'Swat',
  'Gujrat',
  'قصور',
  'مری',
  'لیہ',
  'زیارت',
  'حب',
  'ٹانک',
  'کرک',
  'چمن',
  'پنڈی',
  'اٹک',
  'گجرات',
  'بھکر',
  'خیبر',
  'تھر',
]);
const SHARED_WITH_INDIA = [
  'Punjab',
  'Kashmir',
  'Hyderabad',
  'پنجاب',
  'کشمیر',
  'حیدرآباد',
  'حیدر آباد',
];

const anyOf = (/** @type {string[]} */ names) =>
  new RegExp(`(?<![\\p{L}\\p{M}])(?:${names.join('|')})(?![\\p{L}\\p{M}])`, 'u');
const CLEAR_PLACE = anyOf([...CITIES_EN, ...CITIES_UR].filter((name) => !ALSO_WORDS.has(name)));
const ANY_PLACE = anyOf([...CITIES_EN, ...CITIES_UR]);
const SHARED_PLACE = anyOf(SHARED_WITH_INDIA);

/**
 * True when the place of a story, such as "Swat" or "Lahore, Punjab", is in Pakistan.
 * @param {string} place
 */
export function isPlaceInPakistan(place) {
  const countries = countriesIn(place);
  if (countries.length > 0) return countries.includes('pakistan');
  return ANY_PLACE.test(place) || SHARED_PLACE.test(place);
}

/**
 * True when a text names Pakistan, its people, a place in it, or a leader, party or institution.
 * @param {string} text
 */
export function namesPakistan(text) {
  const countries = countriesIn(text);
  return (
    countries.includes('pakistan') ||
    CLEAR_PLACE.test(text) ||
    (SHARED_PLACE.test(text) && !countries.includes('india')) ||
    namesPakistani(text)
  );
}
