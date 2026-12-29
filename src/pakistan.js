// Names that show a title is about Pakistan, also when it names no place in Pakistan.
// Only used for articles of Pakistani websites that Gemini did not sort, so "PTI" is the party and not the Indian agency.
import { normalizeTitle } from './normalize.js';

// Capitals count: "NAB" is an institution, "police nab two" is not.
const PAKISTANI_EN = new RegExp([
  // Leaders
  '\\b(?:Shehbaz|(?:PM )?Shahbaz Sharif|PM Shahbaz|Nawaz|CM Maryam|Zardari|Bilawal|Bhutto|Imran Khan|Bushra Bibi|Munir|Ishaq Dar|(?:FM|DPM) Dar|Khawaja Asif|Naqvi|Ahsan Iqbal|Aurangzeb|Tarar|Ayaz Sadiq|Fazl(?:ur)? ?Rehman|Barrister Gohar|Gandapur|Sohail Afridi|Murad Ali Shah|Bugti)\\b',
  '^Dar (?!es )',
  // Parties
  '\\b(?:PTI|PML|PMLN|PPP|MQM|JUI|ANP|TLP|Tehreek-e-Insaf)\\b', '(?<!Bangladesh(?:i|[\'’]s)? )Jamaat-e-Islami\\b',
  // Institutions
  '\\b(?:CDF|COAS|CJCSC|CJP|ISPR|ISI|GHQ|NAB|FIA|FBR|SBP|SECP|PTA|PEMRA|NEPRA|OGRA|NADRA|NDMA|PIA|PCB|ECP|PSX|FO)\\b', '^Foreign Office\\b',
  // A Pakistani website writes only "PM" for its own prime minister, and "PM Modi" or "PM of Japan" for others.
  '^(?:PM|Army chief)(?:[\'’]s)?(?:, | (?!of )[a-z])',
].join('|'));

const PAKISTANI_UR = new RegExp(`(?<!\\p{L})(?:${[
  'شہباز', 'نواز شریف', 'مریم نواز', 'زرداری', 'بلاول', 'بھٹو', 'عمران خان', 'بشری بی بی', 'عاصم منیر', 'فیلڈ مارشل', 'صدر مملکت', 'اسحاق ڈار', 'خواجہ آصف', 'محسن نقوی', 'احسن اقبال', 'محمد اورنگزیب', 'تارڑ', 'ایاز صادق', 'فضل الرحم[اٰ]?ن', 'بیرسٹر گوہر', 'گنڈا ?پور', 'سہیل آفریدی', 'مراد علی شاہ', 'سرفراز بگٹی',
  'پی ٹی آئی', 'تحریک انصاف', 'مسلم لیگ', 'ن لیگ', 'پیپلز ?پارٹی', 'ایم کیو ایم', 'جے یو آئی', 'اے این پی', 'ٹی ایل پی', '(?<!بنگلہ دیش (?:کی )?)جماعت اسلامی',
  'پاک (?:فوج|آرمی|فضائیہ|بحریہ)', 'آئی ایس پی آر', 'آئی ایس آئی', 'نیب', 'ایف آئی اے', 'ایف بی آر', 'اسٹیٹ بینک', 'پی سی بی', 'پی آئی اے', 'نادرا', 'پیمرا', 'نیپرا', 'اوگرا', 'ترجمان دفتر خارجہ',
  '^(?:دفتر خارجہ|(?:وزیر ?اعظم|آرمی چیف) (?:کا|کی|کے|نے|سے|آج|اور))',
].join('|')})(?!\\p{L})`, 'u');

/** True when a title names a Pakistani leader, party or institution, in English or Urdu. @param {string} title */
export const namesPakistani = (title) => PAKISTANI_EN.test(title.trim()) || PAKISTANI_UR.test(normalizeTitle(title));
