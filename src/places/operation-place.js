// The provinces and districts of Pakistan that a report about the army, police or militants names.
// Operations in two places are two events, also when one press release tells both.
const PAKISTAN_PROVINCES = {
  kp: [
    'Khyber Pakhtunkhwa,KP,K-P,K P(?! Sharma| Oli),KPK,Khyber,Waziristan,Bannu,Lakki Marwat,Tank,Dera Ismail Khan,DI Khan,D I Khan,Karak,Kohat,Hangu,Kurram,Parachinar,Orakzai,Mohmand,Bajaur,Swat,Buner,Dir,Chitral,Peshawar,Mardan,Nowshera,Charsadda,Swabi',
    'خیبر پختونخوا,خیبرپختونخوا,کے پی,خیبر,وزیرستان,بنوں,لکی مروت,ٹانک,ڈیرہ اسماعیل خان,ڈی آئی خان,کرک,کوہاٹ,ہنگو,کرم,پاراچنار,اورکزئی,مہمند,باجوڑ,سوات,بونیر,دیر بالا,چترال,پشاور,مردان,نوشہرہ,چارسدہ,صوابی',
    6,
    4,
  ],
  balochistan: [
    'Balochistan,Baluchistan,Baloch,Noshki,Nushki,Quetta,Turbat,Kech,Panjgur,Khuzdar,Kalat,Mastung,Chagai,Sibi,Bolan,Zhob,Loralai,Pishin,Chaman,Gwadar,Dera Bugti,Kohlu,Lasbela,Ziarat,Harnai,Awaran,Washuk,Kharan',
    'بلوچستان,بلوچ,نوشکی,کوئٹہ,تربت,کیچ,پنجگور,خضدار,قلات,مستونگ,چاغی,سبی,بولان,ژوب,لورالائی,پشین,گوادر,ڈیرہ بگٹی,کوہلو,لسبیلہ,ہرنائی,آواران,واشک,خاران',
    3,
    2,
  ],
  sindh: ['Sindh,Karachi,Sukkur,Kashmore,Ghotki', 'سندھ,کراچی,سکھر,کشمور,گھوٹکی', 1, 1],
  punjab: [
    'Punjab,Lahore,Rawalpindi,Mianwali,Dera Ghazi Khan,DG Khan,Attock',
    'پنجاب,لاہور,راولپنڈی,میانوالی,ڈیرہ غازی خان,اٹک',
    1,
    1,
  ],
};
// One name for each district in both languages: [English, Urdu].
const SAME_DISTRICT = {
  nushki: 'noshki',
  'dera ismail khan': 'di khan',
  'd i khan': 'di khan',
  'dera ghazi khan': 'dg khan',
  parachinar: 'kurram',
  نوشکی: 'noshki',
  کوئٹہ: 'quetta',
  تربت: 'turbat',
  کیچ: 'kech',
  پنجگور: 'panjgur',
  خضدار: 'khuzdar',
  قلات: 'kalat',
  مستونگ: 'mastung',
  چاغی: 'chagai',
  سبی: 'sibi',
  بولان: 'bolan',
  ژوب: 'zhob',
  گوادر: 'gwadar',
  وزیرستان: 'waziristan',
  بنوں: 'bannu',
  'لکی مروت': 'lakki marwat',
  ٹانک: 'tank',
  'ڈیرہ اسماعیل خان': 'di khan',
  'ڈی آئی خان': 'di khan',
  کرک: 'karak',
  کوہاٹ: 'kohat',
  ہنگو: 'hangu',
  کرم: 'kurram',
  پاراچنار: 'kurram',
  اورکزئی: 'orakzai',
  مہمند: 'mohmand',
  باجوڑ: 'bajaur',
  سوات: 'swat',
  پشاور: 'peshawar',
  مردان: 'mardan',
  کراچی: 'karachi',
  سکھر: 'sukkur',
  کشمور: 'kashmore',
  گھوٹکی: 'ghotki',
  لاہور: 'lahore',
  راولپنڈی: 'rawalpindi',
  میانوالی: 'mianwali',
  'ڈیرہ غازی خان': 'dg khan',
  اٹک: 'attock',
};

const OPERATION_PLACES = Object.entries(PAKISTAN_PROVINCES).flatMap(
  ([province, [en, ur, ownEn, ownUr]]) =>
    [
      [en, ownEn],
      [ur, ownUr],
    ].flatMap(([names, own]) =>
      names.split(',').map((name, index) => ({
        province,
        district: index < own ? null : (SAME_DISTRICT[name.toLowerCase()] ?? name.toLowerCase()),
        // Capitals count: "tank" and "kech" are also words. In Urdu "خیبر" is also a part of the
        // name of the province.
        pattern: new RegExp(`(?<![\\p{L}\\p{M}])${name}(?![\\p{L}\\p{M}])`, 'u'),
      })),
    ),
);

// Returns `{ provinces, districts }` as sets of names such as "kp" and "noshki".
export function operationPlacesIn(text) {
  const found = OPERATION_PLACES.filter(({ pattern }) => pattern.test(String(text ?? '')));
  return {
    provinces: new Set(found.map(({ province }) => province)),
    districts: new Set(found.map(({ district }) => district).filter(Boolean)),
  };
}

const OPERATION =
  /\b(?:militants?|terrorists?|insurgents?|rebels?|operations?|security (?:forces|personnel|post)|soldiers?|troops|army post|martyred|checkposts?|IBOs?)\b|دہشت ?گرد|عسکریت|آپریشن|سی?کیورٹی (?:فورسز|اہلکار)|فوجی|جوان شہید|اہلکار شہید|چوکی|فتنہ/i;

export const isOperation = (text) => OPERATION.test(String(text ?? ''));

// The places of a report (a title, better with its summary on the next line). The title decides.
function placesOfReport(text) {
  const inTitle = operationPlacesIn(text.split('\n')[0]);
  if (inTitle.provinces.size > 0) return inTitle;
  return operationPlacesIn(text);
}

// True when a report is about operations in two or more provinces, and the other one about one of
// them: "45 killed in KP and Balochistan" has the deaths of "23 killed in Noshki" again.
export function isTotalWith(total, single) {
  if (!isOperation(total) || !isOperation(single)) return false;
  const [all, one] = [total, single].map((text) => placesOfReport(text).provinces);
  return all.size >= 2 && one.size === 1 && [...one].every((province) => all.has(province));
}

// True when two reports (each a title, better with its summary on the next line) tell of operations
// in different places. A report about two provinces is not the report about one of them.
export function isOtherOperation(left, right) {
  if (!isOperation(left) || !isOperation(right)) return false;
  const [a, b] = [left, right].map(placesOfReport);
  if (a.provinces.size === 0 || b.provinces.size === 0) return false;
  const isEqual =
    a.provinces.size === b.provinces.size && [...a.provinces].every((one) => b.provinces.has(one));
  if (!isEqual) return true;
  return (
    a.districts.size > 0 &&
    b.districts.size > 0 &&
    ![...a.districts].some((one) => b.districts.has(one))
  );
}
