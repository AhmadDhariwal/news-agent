import categories from '../../config/categories.json' with { type: 'json' };

const beats = [
  'pakistan',
  'pakistan',
  'world',
  'pakistan',
  'world',
  'world',
  'business',
  'technology',
  'sport',
  'entertainment',
];
const towns = [
  ['Mehrabad', 'مہر آباد'],
  ['Gulport', 'گل پورٹ'],
  ['Noor Bay', 'نور بے'],
  ['Roshanpur', 'روشن پور'],
  ['Sahilpur', 'ساحل پور'],
  ['Nahrabad', 'نہر آباد'],
];
const basePics = [
  'train',
  'library',
  'ferry',
  'solar',
  'lake',
  null,
  'market',
  null,
  null,
  'cinema',
];
export const picUrl = (name) => (name ? 'https://example.org/pic/' + name : null);

const reports = [
  [
    'A night train brings {city} closer to the coast',
    'رات کی نئی ٹرین سے {city} اور ساحل کے درمیان سفر آسان',
    'The first overnight service leaves on Friday. A direct route cuts two hours from the journey and keeps fares unchanged.',
    'پہلی ٹرین جمعہ کی رات روانہ ہوگی۔ براہ راست سفر میں دو گھنٹے کم لگیں گے اور کرایہ وہی رہے گا۔',
  ],
  [
    '{city} opens its school libraries to the public',
    '{city} کے اسکولوں کی لائبریریاں عوام کے لیے کھل گئیں',
    'Residents can borrow three books at a time with a free neighbourhood card. Evening reading rooms stay open until eight.',
    'مفت مقامی کارڈ کی مدد سے شہری ایک وقت میں تین کتابیں لے سکتے ہیں۔ شام کو مطالعہ گاہ آٹھ بجے تک کھلی رہے گی۔',
  ],
  [
    'Island ferry returns to {city} after a long winter',
    'طویل سردیوں کے بعد {city} کی فیری سروس بحال',
    'Two morning crossings will connect the island to the mainland each day. Freight vans get a separate afternoon sailing.',
    'روزانہ صبح دو کشتیاں جزیرے سے ساحل تک جائیں گی۔ مال بردار گاڑیوں کے لیے سہ پہر کی الگ سروس ہوگی۔',
  ],
  [
    'Farmers in {city} share a solar pump',
    '{city} کے کسانوں کا مشترکہ شمسی پمپ',
    'Twelve growers split the cost and take turns watering their fields. Fuel bills fell by half during the dry spell.',
    'بارہ کسانوں نے مل کر اخراجات اٹھائے اور اب باری باری کھیت سیراب کرتے ہیں۔ خشک موسم میں ایندھن کا خرچ آدھا رہ گیا۔',
  ],
  [
    'A wetland outside {city} fills again',
    '{city} کے قریب جھیل پھر بھر گئی',
    'Herons have returned to nest along the eastern bank. Local wardens asked visitors to stay on the wooden walkway.',
    'مشرقی کنارے پر بگلے دوبارہ گھونسلے بنانے لگے ہیں۔ مقامی محافظوں نے سیاحوں سے لکڑی کے راستے پر رہنے کی اپیل کی ہے۔',
  ],
  [
    'New cycle lanes link two halves of {city}',
    '{city} میں سائیکل کے نئے راستے',
    'A disused bridge now carries bikes and pedestrians. Commuters cross the canal in ten minutes without heavy traffic.',
    'پرانا پل اب سائیکل سواروں اور پیدل چلنے والوں کے لیے کھول دیا گیا ہے۔ مسافر دس منٹ میں نہر پار کر سکتے ہیں۔',
  ],
  [
    '{city} market cuts stall fees in half',
    '{city} کی منڈی میں دکانوں کی فیس نصف',
    'The lower rate applies to small traders until spring. Fruit growers expect steadier weekday sales as a result.',
    'چھوٹے تاجروں کو بہار تک رعایت ملے گی۔ پھل اگانے والوں کو عام دنوں میں بہتر فروخت کی توقع ہے۔',
  ],
  [
    'Students map heat across {city}',
    'طلبہ نے {city} میں گرمی کا نقشہ بنایا',
    'Sensors on buses record street temperatures every minute. City planners will use the readings to choose new tree rows.',
    'بسوں پر لگے آلات ہر منٹ درجہ حرارت ریکارڈ کرتے ہیں۔ شہری منصوبہ ساز اس کی مدد سے نئے درخت لگانے کی جگہیں چنیں گے۔',
  ],
  [
    '{city} wins the river cup by one run',
    '{city} نے ریور کپ ایک رن سے جیت لیا',
    'A run-out on the last ball decided the final. Spectators packed the grassy embankment for the closing overs.',
    'آخری گیند پر رن آؤٹ نے فائنل کا فیصلہ کر دیا۔ آخری اوورز کے لیے تماشائی بڑی تعداد میں کنارے پر جمع تھے۔',
  ],
  [
    'Silent cinema returns to {city}',
    '{city} میں خاموش فلموں کی واپسی',
    'Local musicians will accompany three films in the old courtyard. Tickets are sold at the gate an hour before dusk.',
    'پرانے صحن میں تین فلموں کے ساتھ مقامی موسیقار دھنیں بجائیں گے۔ ٹکٹ غروب آفتاب سے ایک گھنٹہ پہلے دروازے پر ملیں گے۔',
  ],
];

export const sourceNames = [
  'Harbour Post',
  'Rail Ledger',
  'Valley Wire',
  'Sun News',
  'Bay News',
  'The Echo',
  'Field Wire',
  'Hill Mail',
];

function report(i, day, lang) {
  const row = reports[i];
  const headline = row[lang].replace('{city}', towns[day][lang]);
  const what_happened = row[2 + lang];
  if (i) return { headline, what_happened, reading: null };
  const [first, second, why_it_matters, background] = lang
    ? [
        'نہر ایکسپریس رات نو بجے مرکزی اسٹیشن سے روانہ ہوگی۔ صبح چھ بجے مسافر بندرگاہ پر اتریں گے، جہاں پہلی بس ان کا انتظار کرے گی۔',
        'مسافر پہلے دریا کے پل پر ٹرین بدلتے تھے۔ اب اسی گاڑی میں ساحل تک جا سکیں گے۔ پہلے ہفتے کے لیے ٹکٹ بدھ کو دستیاب ہوں گے۔',
        'مسافر ایک دن میں ساحل پر کام مکمل کر کے رات کو واپس روانہ ہو سکیں گے۔',
        'گزشتہ سال پل کی مرمت کے دوران براہ راست سروس بند کر دی گئی تھی۔',
      ]
    : [
        'The Nahr Express will leave Central Station at nine each evening. By six the next morning, passengers will be at the harbour, in time for the first bus along the shore.',
        'Until now, travellers had to change trains at River Bridge. They can stay in the same carriage all the way to the coast. Tickets for the first week go on sale on Wednesday.',
        'Passengers can spend a full working day on the coast and still catch the return train that night.',
        'Direct trains stopped last year while crews repaired the bridge.',
      ];
  return { headline, what_happened, reading: [first, second], why_it_matters, background };
}

/** Realistic 30-story final edition covering all sections, long headlines, missing pictures, non-AI, and single-language cases. */
function finalEditionStories() {
  const leadEn = {
    ...report(0, 5, 0),
    conflicting_reports:
      'Station managers said two extra coaches are ready for peak weekends, while union stewards said only one coach passed inspection.',
  };
  const leadUr = {
    ...report(0, 5, 1),
    conflicting_reports:
      'اسٹیشن انتظامیہ کا کہنا ہے کہ ہفتے کے آخر کے لیے دو اضافی ڈبے تیار ہیں، جبکہ یونین نمائندوں کے مطابق صرف ایک ڈبے کا معائنہ مکمل ہوا ہے۔',
  };
  return [
    // 51: Lead (Pakistan)
    {
      category: 'pakistan',
      importance: 10,
      country: 'Pakistan',
      world_region: null,
      topic: 'national',
      event_id: 6,
      pic: 'train',
      sources: 2,
      is_ai: true,
      en: leadEn,
      ur: leadUr,
      read_also: [
        {
          name: 'Bay Dispatch',
          title: 'Coastal rail timetables reviewed ahead of winter travel',
          url: 'https://example.org/read-also/1',
          label: null,
        },
        {
          name: 'Crescent Wire',
          title: 'Port buses extend morning departure hours for rail passengers',
          url: 'https://example.org/read-also/2',
          label: 'state',
        },
      ],
    },
    // 52: Pakistan — update with earlier version, 1 source, library pic (used by e2e/media.js)
    {
      category: 'pakistan',
      importance: 9,
      country: 'Pakistan',
      world_region: null,
      topic: 'national',
      pic: 'library',
      sources: 1,
      is_ai: true,
      update: {
        what_changed: 'Evening hours were extended to 8 PM across all fourteen district branches.',
        oldEn: {
          headline: 'Nahrabad prepares to open school libraries to residents',
          what_happened:
            'District officials announced a pilot plan to open six school reading rooms next month.',
          reading: null,
        },
        oldUr: {
          headline: 'نہر آباد میں اسکولوں کی لائبریریاں عوام کے لیے کھولنے کی تیاری',
          what_happened:
            'ضلعی حکام نے آئندہ ماہ چھ اسکولوں کی مطالعہ گاہیں کھولنے کے منصوبے کا اعلان کیا۔',
          reading: null,
        },
      },
      en: report(1, 5, 0),
      ur: report(1, 5, 1),
    },
    // 53: Pakistan — very long English & Urdu headline
    {
      category: 'pakistan',
      importance: 8,
      country: 'Pakistan',
      world_region: null,
      topic: 'provincial',
      pic: 'solar',
      sources: 2,
      is_ai: true,
      en: {
        headline:
          'Provincial irrigation board approves shared solar canal pumps and lined feeder channels for forty drought-hit villages across upper Nahrabad',
        what_happened:
          'Work starts in January under a three-year maintenance agreement with village committees. Engineers expect water losses along sandy banks to fall by a third.',
        reading: null,
      },
      ur: {
        headline:
          'بالائی نہر آباد کے چالیس خشک سالی سے متاثرہ دیہات کے لیے مشترکہ شمسی نہری پمپ اور پختہ کھالوں کے طویل مدتی منصوبے کی منظوری دے دی گئی',
        what_happened:
          'گاؤں کی کمیٹیوں کے ساتھ تین سالہ دیکھ بھال کے معاہدے کے تحت کام جنوری میں شروع ہوگا۔ انجینئروں کو توقع ہے کہ ریتیلے کناروں پر پانی کا ضیاع ایک تہائی کم ہو جائے گا۔',
        reading: null,
      },
    },
    // 54: Pakistan — 8 sources with state and government labels
    {
      category: 'pakistan',
      importance: 8,
      country: 'Pakistan',
      world_region: null,
      topic: 'economy',
      pic: 'market',
      sources: 8,
      is_ai: true,
      en: {
        headline: 'Wholesale grain markets cut cold-storage fees before the winter harvest',
        what_happened:
          'Eight district boards signed on to a flat weekly rate for small growers. Warehouses must publish daily stock counts at the main gate.',
        reading: null,
      },
      ur: {
        headline: 'سردیوں کی فصل سے پہلے غلہ منڈیوں نے کولڈ اسٹوریج کے کرایوں میں کمی کر دی',
        what_happened:
          'آٹھ ضلعی بورڈز نے چھوٹے کسانوں کے لیے یکساں ہفتہ وار نرخ پر اتفاق کیا ہے۔ گوداموں کو مرکزی دروازے پر روزانہ ذخیرے کی تفصیل آویزاں کرنا ہوگی۔',
        reading: null,
      },
    },
    // 55: Pakistan — not AI, no picture
    {
      category: 'pakistan',
      importance: 7,
      country: 'Pakistan',
      world_region: null,
      topic: 'courts',
      pic: null,
      sources: 1,
      is_ai: false,
      en: {
        headline: 'High court orders municipal registry to publish land transfer delays',
        what_happened:
          'The bench directed the registrar to submit monthly pending lists within fourteen days. Applicants had complained of six-month waits for simple boundary corrections.',
        reading: null,
      },
      ur: {
        headline:
          'عدالت عالیہ کا بلدیاتی رجسٹری کو اراضی انتقال میں تاخیر کی فہرست شائع کرنے کا حکم',
        what_happened:
          'بینچ نے رجسٹرار کو چودہ دن کے اندر زیر التوا درخواستوں کی ماہانہ فہرست جمع کرانے کی ہدایت کی۔ سائلین نے معمولی درستگیوں میں چھ ماہ کی تاخیر کی شکایت کی تھی۔',
        reading: null,
      },
    },
    // 56: Pakistan — deliberately broken picture (missing)
    {
      category: 'pakistan',
      importance: 7,
      country: 'Pakistan',
      world_region: null,
      topic: 'security',
      pic: 'missing',
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Highway patrol adds fog beacons along the river viaduct',
        what_happened:
          'Solar amber lights now mark every kilometre between Nahrabad and Roshanpur. Convoy escorts will run when visibility drops below fifty metres.',
        reading: null,
      },
      ur: {
        headline: 'موٹروے پولیس نے دریائی پل پر دھند سے خبردار کرنے والی نئی روشنیاں نصب کر دیں',
        what_happened:
          'نہر آباد اور روشن پور کے درمیان ہر کلومیٹر پر شمسی روشنیاں لگائی گئی ہیں۔ حد نگاہ پچاس میٹر سے کم ہونے پر گاڑیوں کو قافلوں کی صورت میں گزارا جائے گا۔',
        reading: null,
      },
    },
    // 57: Pakistan — English only, no picture
    {
      category: 'pakistan',
      importance: 7,
      country: 'Pakistan',
      world_region: null,
      topic: 'national',
      pic: null,
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Postal savings offices extend Saturday counter hours in rural tehsils',
        what_happened:
          'Pensioners will be able to collect monthly stipends until two in the afternoon. Queue tokens are now issued from an outdoor shade counter.',
        reading: null,
      },
      ur: null,
    },
    // 58: Pakistan — Urdu only, long Urdu headline
    {
      category: 'pakistan',
      importance: 6,
      country: 'Pakistan',
      world_region: null,
      topic: 'provincial',
      pic: 'lake',
      sources: 1,
      is_ai: true,
      en: null,
      ur: {
        headline:
          'ساحلی اضلاع میں ماہی گیروں کی تربیت، موسمی انتباہی نظام اور محفوظ کشتی رانی کے نئے مراکز قائم کرنے کا باضابطہ اعلان کر دیا گیا',
        what_happened:
          'نئے مراکز میں روزانہ موسم کی تازہ صورتحال اور لائف جیکٹس کی جانچ مفت فراہم کی جائے گی۔ ابتدائی مرحلے میں تین بندرگاہوں کو شامل کیا گیا ہے۔',
        reading: null,
      },
    },
    // 59: Pakistan — reading version, no picture
    {
      category: 'pakistan',
      importance: 6,
      country: 'Pakistan',
      world_region: null,
      topic: 'economy',
      pic: null,
      sources: 2,
      is_ai: true,
      en: {
        headline: 'Cotton ginning mills test low-dust air filters in Sahilpur',
        what_happened:
          'Five mills fitted fabric collectors before the mid-winter picking season. Clinic doctors nearby will track respiratory visits through March.',
        reading: [
          'Mill owners in Sahilpur installed washable filter banks across five ginning halls after workers complained of heavy lint during night shifts.',
          'Local health officers welcomed the trial and said dust counts will be measured weekly outside the factory gates.',
        ],
        why_it_matters:
          'Seasonal lint affects thousands of seasonal labourers and families living beside ginning yards.',
      },
      ur: {
        headline: 'ساحل پور کی کاٹن جننگ ملوں میں کم دھول والے ایئر فلٹرز کا تجربہ',
        what_happened:
          'پانچ ملوں نے سردیوں کی چنائی سے پہلے کپڑے کے فلٹر نصب کیے ہیں۔ قریبی کلینک کے ڈاکٹر مارچ تک سانس کے مریضوں کا ریکارڈ مرتب کریں گے۔',
        reading: [
          'رات کی شفٹ میں مزدوروں کی شکایات کے بعد ساحل پور کی پانچ جننگ ملوں میں دھونے کے قابل ایئر فلٹر لگائے گئے ہیں۔',
          'مقامی محکمہ صحت کے افسران نے اس اقدام کا خیر مقدم کیا اور کہا کہ فیکٹری کے باہر ہر ہفتے گرد کا معائنہ کیا جائے گا۔',
        ],
        why_it_matters:
          'موسمی دھول ہزاروں مزدوروں اور ملوں کے قریب رہنے والے خاندانوں کی صحت کو متاثر کرتی ہے۔',
      },
    },
    // 60: Pakistan — bilingual, ferry pic
    {
      category: 'pakistan',
      importance: 6,
      country: 'Pakistan',
      world_region: null,
      topic: 'other',
      pic: 'ferry',
      sources: 1,
      is_ai: true,
      en: {
        headline: 'River ferry landing at Gulport gets covered waiting benches',
        what_happened:
          'Carpenters finished the timber shelter ahead of the January rain. Foot passengers no longer share the narrow ramp with loading carts.',
        reading: null,
      },
      ur: {
        headline: 'گل پورٹ کے دریائی گھاٹ پر مسافروں کے لیے سایہ دار بینچ تیار',
        what_happened:
          'جنوری کی بارشوں سے پہلے لکڑی کا سایہ دار شیڈ مکمل کر لیا گیا ہے۔ پیدل مسافروں کے لیے سامان لادنے والی گاڑیوں سے الگ راستہ بنایا گیا ہے۔',
        reading: null,
      },
    },

    // 61..69: World (9 stories across regions + 1 without region/country)
    // 61: World (south-asia, Sundara) — shares event_id 6 with story 51 (related story!)
    {
      category: 'world',
      importance: 9,
      country: 'Sundara',
      world_region: 'south-asia',
      event_id: 6,
      pic: 'ferry',
      sources: 2,
      is_ai: true,
      en: {
        headline: 'Sundara customs opens a dedicated berth for coastal train freight',
        what_happened:
          'Port clerks in Sundara will pre-clear containers linked to the new overnight coastal rail schedule. Shippers expect turnaround times to drop by six hours.',
        reading: null,
      },
      ur: {
        headline: 'سندارا کسٹمز نے ساحلی ریل کے سامان کے لیے الگ برتھ کھول دی',
        what_happened:
          'سندارا کی بندرگاہ پر رات کی ساحلی ٹرین سے منسلک کنٹینرز کی جانچ پہلے سے مکمل کی جائے گی۔ تاجروں کو سامان کی ترسیل میں چھ گھنٹے کی بچت کی توقع ہے۔',
        reading: null,
      },
    },
    // 62: World (middle-east, Qamar) — very long bilingual headline
    {
      category: 'world',
      importance: 8,
      country: 'Qamar',
      world_region: 'middle-east',
      pic: 'solar',
      sources: 2,
      is_ai: true,
      en: {
        headline:
          'Qamar energy ministry signs twenty-year desalination and solar battery storage pact to supply three coastal municipalities without diesel backup',
        what_happened:
          'Construction begins along the southern salt flats in April. Officials said grid batteries will cover evening peak demand during summer months.',
        reading: null,
      },
      ur: {
        headline:
          'قمر کی وزارت توانائی نے ڈیزل کے بغیر تین ساحلی شہروں کو پانی اور بجلی کی فراہمی کے لیے بیس سالہ شمسی بیٹری منصوبے پر دستخط کر دیے',
        what_happened:
          'جنوبی ساحلی میدانوں میں تعمیراتی کام اپریل میں شروع ہوگا۔ حکام کے مطابق گرمیوں میں شام کے اوقات کی طلب گرڈ بیٹریوں سے پوری کی جائے گی۔',
        reading: null,
      },
    },
    // 63: World (europe, Norland) — no picture, government label
    {
      category: 'world',
      importance: 8,
      country: 'Norland',
      world_region: 'europe',
      pic: null,
      sources: 3,
      is_ai: true,
      en: {
        headline: 'Norland parliament votes to cap domestic rail ticket rises for two years',
        what_happened:
          'Lawmakers linked annual fare changes to regional wage growth instead of fuel costs. Commuter associations praised the freeze on monthly passes.',
        reading: null,
      },
      ur: {
        headline:
          'نورلینڈ کی پارلیمان نے دو سال تک اندرون ملک ریل کرایوں میں اضافے کی حد مقرر کر دی',
        what_happened:
          'ارکان نے سالانہ کرایوں کو ایندھن کے بجائے علاقائی اجرت میں اضافے سے منسلک کر دیا۔ مسافر تنظیموں نے ماہانہ پاس کی قیمت برقرار رکھنے کا خیر مقدم کیا۔',
        reading: null,
      },
    },
    // 64: World (china-east-asia, Kharim) — is_ai: false, state source
    {
      category: 'world',
      importance: 7,
      country: 'Kharim',
      world_region: 'china-east-asia',
      pic: 'market',
      sources: 1,
      stateSource: true,
      is_ai: false,
      en: {
        headline: 'Kharim port authority automates overnight container cranes',
        what_happened:
          'Remote operators now handle twelve electric cranes from a central harbour tower. Night shifts cut yard lighting noise for nearby flats.',
        reading: null,
      },
      ur: {
        headline: 'خارم پورٹ اتھارٹی نے رات کے وقت کنٹینر کرینوں کو خودکار بنا دیا',
        what_happened:
          'مرکزی ٹاور سے آپریٹرز اب بارہ برقی کرینیں چلاتے ہیں۔ رات کی شفٹ میں قریبی رہائشی عمارتوں کے لیے شور اور روشنی کم ہو گئی ہے۔',
        reading: null,
      },
    },
    // 65: World (russia-ukraine, Belavia) — conflicting reports, no picture
    {
      category: 'world',
      importance: 7,
      country: 'Belavia',
      world_region: 'russia-ukraine',
      pic: null,
      sources: 2,
      is_ai: true,
      en: {
        headline: 'Border transit talks in Belavia pause over grain inspection rules',
        what_happened:
          'Envoys agreed to keep rail crossings open while technical teams review lab certificates. Both sides will reconvene next Tuesday.',
        reading: null,
        conflicting_reports:
          'Belavia customs blamed slow software links, while exporters said extra manual sampling caused the three-day queue.',
      },
      ur: {
        headline: 'بیلاویا میں سرحدی گزرگاہوں پر غلے کے معائنے کے اصولوں پر مذاکرات مؤخر',
        what_happened:
          'نمائندوں نے تکنیکی جائزے تک ریل گزرگاہیں کھلی رکھنے پر اتفاق کیا ہے۔ دونوں فریق آئندہ منگل کو دوبارہ ملاقات کریں گے۔',
        reading: null,
        conflicting_reports:
          'بیلاویا کسٹمز نے سست سافٹ ویئر کو وجہ قرار دیا، جبکہ برآمد کنندگان کے مطابق اضافی دستی معائنے سے تین دن کی قطار لگی۔',
      },
    },
    // 66: World (americas, Verona Bay) — reading paragraphs, lake pic
    {
      category: 'world',
      importance: 7,
      country: 'Verona Bay',
      world_region: 'americas',
      pic: 'lake',
      sources: 2,
      is_ai: true,
      en: {
        headline: 'Verona Bay restores marshland to absorb winter storm tides',
        what_happened:
          'Crews removed three kilometres of concrete seawall and planted native reeds. Insurance surveyors expect lower flood claims along the harbour road.',
        reading: [
          'City engineers in Verona Bay replaced an ageing seawall with terraced reed beds designed to slow incoming winter swells.',
          'Birdwatchers and local schools helped plant forty thousand seedlings before the high tides arrived.',
        ],
      },
      ur: {
        headline: 'ویرونا بے نے سردیوں کے سمندری طوفان روکنے کے لیے دلدلی زمین بحال کر دی',
        what_happened:
          'عملے نے تین کلومیٹر کنکریٹ کی دیوار ہٹا کر مقامی سرکنڈے لگائے ہیں۔ بیمہ ماہرین کو بندرگاہی سڑک پر سیلاب کے نقصانات میں کمی کی توقع ہے۔',
        reading: [
          'ویرونا بے کے انجینئروں نے پرانی کنکریٹ دیوار کی جگہ سرکنڈوں کی قدرتی پٹی بنائی ہے جو سمندری لہروں کی شدت کم کرتی ہے۔',
          'اونچی لہروں کی آمد سے پہلے مقامی اسکولوں اور رضاکاروں نے چالیس ہزار پودے لگائے۔',
        ],
      },
    },
    // 67: World (africa, Taldor) — no picture
    {
      category: 'world',
      importance: 6,
      country: 'Taldor',
      world_region: 'africa',
      pic: null,
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Taldor clinics switch vaccine fridges to rooftop solar packs',
        what_happened:
          'Forty rural dispensaries replaced kerosene coolers this quarter. Nurses said temperature logs stayed steady through four grid outages.',
        reading: null,
      },
      ur: {
        headline: 'تالدور کے کلینکس نے ویکسین فرج شمسی بیٹریوں پر منتقل کر دیے',
        what_happened:
          'اس سہ ماہی میں چالیس دیہی مراکز صحت نے مٹی کے تیل کے کولر ہٹا دیے۔ نرسوں کے مطابق چار مرتبہ بجلی بند ہونے کے باوجود درجہ حرارت برقرار رہا۔',
        reading: null,
      },
    },
    // 68: World (south-asia, Sundara) — library pic
    {
      category: 'world',
      importance: 6,
      country: 'Sundara',
      world_region: 'south-asia',
      pic: 'library',
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Sundara university digitises nineteenth-century harbour ledgers',
        what_happened:
          'Archivists scanned twelve thousand shipping pages in four regional scripts. Researchers can now browse cargo logs free online.',
        reading: null,
      },
      ur: {
        headline: 'سندارا یونیورسٹی نے انیسویں صدی کے بندرگاہی رجسٹر ڈیجیٹل کر دیے',
        what_happened:
          'محققین نے چار علاقائی زبانوں میں بارہ ہزار صفحات اسکین کیے ہیں۔ اب کارگو کا ریکارڈ آن لائن مفت دیکھا جا سکتا ہے۔',
        reading: null,
      },
    },
    // 69: World — no region, no country, no reading, no picture (shows under Other!)
    {
      category: 'world',
      importance: 5,
      country: null,
      world_region: null,
      pic: null,
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Maritime weather buoys expand drift tracking across southern sea lanes',
        what_happened:
          'Shipping agencies deployed eighteen floating sensors to warn crews of sudden cross-currents. Data is broadcast every six hours on open radio.',
        reading: null,
      },
      ur: {
        headline: 'جنوبی سمندری راستوں پر موسمیاتی آلات کا دائرہ مزید وسیع کر دیا گیا',
        what_happened:
          'جہاز رانی کے اداروں نے اچانک لہروں سے خبردار کرنے کے لیے اٹھارہ تیرتے سینسر نصب کیے ہیں۔ اعداد و شمار ہر چھ گھنٹے بعد کھلے ریڈیو پر نشر ہوتے ہیں۔',
        reading: null,
      },
    },

    // 70..72: Business (3 stories)
    {
      category: 'business',
      importance: 7,
      country: 'Pakistan',
      world_region: null,
      pic: 'market',
      sources: 2,
      is_ai: true,
      en: report(6, 5, 0),
      ur: report(6, 5, 1),
    },
    {
      category: 'business',
      importance: 6,
      country: 'Pakistan',
      world_region: null,
      pic: null,
      sources: 1,
      is_ai: true,
      en: {
        headline:
          'Small textile exporters across Roshanpur and Gulport form shared container booking cooperative to cut port demurrage charges',
        what_happened:
          'Thirty-four weaving workshops pooled weekly shipments into full containers. Average clearance costs dropped by eighteen percent in the first month.',
        reading: null,
      },
      ur: {
        headline:
          'روشن پور اور گل پورٹ کے چھوٹے ٹیکسٹائل برآمد کنندگان نے بندرگاہی اخراجات کم کرنے کے لیے مشترکہ کنٹینر بکنگ اتحاد قائم کر لیا',
        what_happened:
          'چونتیس کارخانوں نے ہفتہ وار کھیپ کو مکمل کنٹینرز میں اکٹھا کیا۔ پہلے ماہ میں کلیئرنس کے اوسط اخراجات اٹھارہ فیصد کم ہوئے۔',
        reading: null,
      },
    },
    {
      category: 'business',
      importance: 5,
      country: 'Pakistan',
      world_region: null,
      pic: 'solar',
      sources: 1,
      is_ai: false,
      en: {
        headline: 'Regional dairy cooperative launches glass bottle return scheme',
        what_happened:
          'Corner shops refund a small deposit on clean crates each morning. The plant expects to cut plastic pouch purchases by a quarter.',
        reading: null,
      },
      ur: {
        headline: 'علاقائی ڈیری کوآپریٹو نے شیشے کی بوتلیں واپس کرنے کی اسکیم شروع کر دی',
        what_happened:
          'محلے کی دکانیں ہر صبح صاف کریٹ پر معمولی رقم واپس کرتی ہیں۔ پلانٹ کو پلاسٹک کے تھیلوں کی خریداری میں ایک چوتھائی کمی کی توقع ہے۔',
        reading: null,
      },
    },

    // 73..75: Technology (3 stories)
    {
      category: 'technology',
      importance: 7,
      country: 'Pakistan',
      world_region: null,
      pic: 'library',
      sources: 2,
      is_ai: true,
      en: report(7, 5, 0),
      ur: report(7, 5, 1),
    },
    {
      category: 'technology',
      importance: 6,
      country: 'Norland',
      world_region: 'europe',
      pic: null,
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Open font foundry publishes updated Urdu and Sindhi screen typefaces',
        what_happened:
          'The release reduces file size by thirty percent on mobile connections. Type designers tested legibility on older low-resolution screens.',
        reading: null,
      },
      ur: null,
    },
    {
      category: 'technology',
      importance: 5,
      country: 'Pakistan',
      world_region: null,
      pic: 'train',
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Offline rail timetable kiosks installed at twelve rural junctions',
        what_happened:
          'Low-power e-ink boards refresh arrival estimates over narrowband radio. Travellers no longer need mobile data to check platform changes.',
        reading: [
          'Twelve junction platforms now display live train positions on sunlit e-ink screens powered by small rooftop panels.',
          'Station clerks update delay notes from a keypad whenever signal links go down.',
        ],
      },
      ur: {
        headline: 'بارہ دیہی ریلوے جنکشنز پر آف لائن ٹائم ٹیبل بورڈز نصب',
        what_happened:
          'کم بجلی استعمال کرنے والے ای انک بورڈز ریڈیو سگنل کے ذریعے آمد کے اوقات دکھاتے ہیں۔ مسافروں کو پلیٹ فارم جاننے کے لیے انٹرنیٹ کی ضرورت نہیں رہی۔',
        reading: [
          'بارہ ریلوے جنکشنز پر چھوٹے شمسی پینل سے چلنے والے ای انک بورڈز دھوپ میں بھی صاف دکھائی دیتے ہیں۔',
          'سگنل منقطع ہونے کی صورت میں اسٹیشن کلرک کی پیڈ سے تاخیر کی اطلاع درج کر سکتے ہیں۔',
        ],
      },
    },

    // 76..78: Sport (3 stories)
    {
      category: 'sport',
      importance: 7,
      country: 'Pakistan',
      world_region: null,
      pic: 'lake',
      sources: 1,
      is_ai: true,
      en: null,
      ur: report(8, 5, 1),
    },
    {
      category: 'sport',
      importance: 6,
      country: 'Pakistan',
      world_region: null,
      pic: null,
      sources: 1,
      is_ai: true,
      en: {
        headline: 'District hockey league restores floodlights at three public grounds',
        what_happened:
          'Junior clubs will play Friday evening fixtures for the first time in six years. Entry remains free for school teams.',
        reading: null,
      },
      ur: {
        headline: 'ضلعی ہاکی لیگ کے تین عوامی میدانوں میں فلڈ لائٹس بحال کر دی گئیں',
        what_happened:
          'جونیئر کلبز چھ سال بعد پہلی مرتبہ جمعے کی شام کو مقابلے کھیلیں گے۔ اسکول ٹیموں کے لیے داخلہ بدستور مفت رہے گا۔',
        reading: null,
      },
    },
    {
      category: 'sport',
      importance: 5,
      country: 'Sundara',
      world_region: 'south-asia',
      pic: 'ferry',
      sources: 1,
      is_ai: true,
      en: {
        headline: 'Coastal rowing clubs set February date for annual bay regatta',
        what_happened:
          'Sixteen crews from four towns entered the five-kilometre wooden-boat race. Organisers added a separate youth division this winter.',
        reading: null,
      },
      ur: {
        headline:
          'ساحلی روئنگ کلبوں نے سالانہ کشتی رانی کے مقابلے کے لیے فروری کی تاریخ مقرر کر دی',
        what_happened:
          'چار شہروں کی سولہ ٹیموں نے پانچ کلومیٹر کی لکڑی کی کشتیوں کی دوڑ میں اندراج کرایا ہے۔ اس مرتبہ نوجوانوں کا الگ مرحلہ بھی شامل کیا گیا ہے۔',
        reading: null,
      },
    },

    // 79..80: Entertainment (2 stories)
    {
      category: 'entertainment',
      importance: 6,
      country: 'Pakistan',
      world_region: null,
      pic: 'cinema',
      sources: 1,
      is_ai: false,
      en: report(9, 5, 0),
      ur: report(9, 5, 1),
    },
    {
      category: 'entertainment',
      importance: 5,
      country: 'Pakistan',
      world_region: null,
      pic: null,
      sources: 1,
      is_ai: true,
      en: {
        headline:
          'Restored radio dramas from the nineteen-seventies return to weekend evening broadcasts with original studio musicians',
        what_happened:
          'Sound engineers cleaned forty magnetic tapes stored in the old Mehrabad library. Episodes air at eight each Sunday.',
        reading: null,
      },
      ur: {
        headline:
          'انیس سو ستر کی دہائی کے بحال شدہ ریڈیو ڈرامے اصل اسٹوڈیو سازندوں کے ساتھ ہفتہ وار شام کی نشریات میں واپس آ گئے',
        what_happened:
          'ساؤنڈ انجینئروں نے مہر آباد کی پرانی لائبریری میں محفوظ چالیس ٹیپس کو صاف کیا ہے۔ اقساط ہر اتوار رات آٹھ بجے نشر ہوں گی۔',
        reading: null,
      },
    },
  ];
}

export async function seed(db) {
  for (const c of categories)
    await db.query(
      'INSERT INTO categories VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      Object.values(c),
    );
  await db.exec(`INSERT INTO poems(poet,title,body,language,source_url)
    VALUES ('Mira Nahr','Dawn','A sparrow stitches morning to the sky.','en','https://example.org/poem')`);
  const now = Date.now();
  const date = new Date(now + 5 * 3600000);
  const slots = ['21:00', '10:00', '11:00', '15:00', '18:00', '21:00'];

  for (const [day, slot] of slots.entries()) {
    const stamp = new Date(+date - (day ? 0 : 86400000)).toISOString().slice(0, 10);
    const sent = stamp + 'T' + slot + ':00+05:00';
    await db.query(
      `INSERT INTO editions(edition_date,slot,status,sent_at,poem_id,headlines)
      VALUES ($1,$2,'sent',$3,1,$4)`,
      [
        stamp,
        slot,
        sent,
        JSON.stringify([
          {
            title: 'Garden gate reopens',
            url: 'https://example.org/garden',
            source_name: 'Garden Wire',
          },
        ]),
      ],
    );

    if (day < 5) {
      for (const [i, category] of beats.entries()) {
        const en = report(i, day, 0),
          ur = report(i, day, 1);
        let country = 'Pakistan';
        let worldRegion = null;
        if (category === 'world') {
          country = i === 4 ? 'Sundara' : 'Norland';
          worldRegion = i === 4 ? 'south-asia' : 'europe';
        }
        const {
          rows: [{ id }],
        } = await db.query(
          `INSERT INTO stories(category,importance,headline,country,world_region,event_id,topic)
          VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [
            category,
            10 - i,
            en.headline,
            country,
            worldRegion,
            i === 0 || i === 2 ? day + 1 : null,
            i % 2 === 1 ? 'provincial' : 'national',
          ],
        );
        let sourceCount = 1;
        if (i === 4) sourceCount = 8;
        else if (i === 0) sourceCount = 2;
        const sources = sourceNames.slice(0, sourceCount).map((source_name, k) => ({
          source_name,
          title: en.headline,
          url: 'https://example.org/' + id + '/' + k,
          label: k === 2 ? 'state' : null,
        }));
        await db.query('SELECT save_story_versions_with_source($1)', [
          JSON.stringify([
            {
              story_id: id,
              content_en: i === 8 ? null : en,
              content_ur: i === 7 ? null : ur,
              is_ai: i !== 9,
              image_url: picUrl(basePics[i]),
              published_at: new Date(Date.parse(sent) - (10 + i * 9) * 60000),
              sources,
            },
          ]),
        ]);
        const {
          rows: [{ vid }],
        } = await db.query('SELECT max(id) AS vid FROM story_versions WHERE story_id=$1', [id]);
        await db.query(
          'INSERT INTO edition_items(edition_id,story_version_id,position) VALUES ($1,$2,$3)',
          [day + 1, vid, i + 1],
        );
      }
    } else {
      const items = finalEditionStories();
      for (const [i, item] of items.entries()) {
        const {
          rows: [{ id }],
        } = await db.query(
          `INSERT INTO stories(category,importance,headline,country,world_region,event_id,topic)
          VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [
            item.category,
            item.importance,
            item.en?.headline ?? item.ur?.headline ?? 'Story',
            item.country,
            item.world_region,
            item.event_id ?? null,
            item.topic ?? null,
          ],
        );
        const sources = sourceNames.slice(0, item.sources).map((source_name, k) => {
          let label = null;
          if (item.stateSource || k === 2) label = 'state';
          else if (k === 3) label = 'government';
          return {
            source_name,
            title: item.en?.headline ?? item.ur?.headline ?? 'Story',
            url: 'https://example.org/' + id + '/' + k,
            label,
          };
        });
        const pubTime = new Date(Date.parse(sent) - (5 + i * 4) * 60000);
        if (item.update) {
          await db.query('SELECT save_story_versions_with_source($1)', [
            JSON.stringify([
              {
                story_id: id,
                content_en: item.update.oldEn,
                content_ur: item.update.oldUr,
                is_ai: true,
                image_url: picUrl(item.pic),
                published_at: new Date(Date.parse(sent) - 4 * 3600000),
                sources,
              },
            ]),
          ]);
          const {
            rows: [{ old_vid }],
          } = await db.query('SELECT max(id) AS old_vid FROM story_versions WHERE story_id=$1', [
            id,
          ]);
          await db.query(
            'INSERT INTO edition_items(edition_id,story_version_id,position) VALUES ($1,$2,$3)',
            [5, old_vid, 11],
          );
        }
        await db.query('SELECT save_story_versions_with_source($1)', [
          JSON.stringify([
            {
              story_id: id,
              what_changed: item.update?.what_changed ?? null,
              content_en: item.en,
              content_ur: item.ur,
              is_ai: item.is_ai,
              image_url: picUrl(item.pic),
              published_at: pubTime,
              sources,
            },
          ]),
        ]);
        const {
          rows: [{ vid }],
        } = await db.query('SELECT max(id) AS vid FROM story_versions WHERE story_id=$1', [id]);
        await db.query(
          'INSERT INTO edition_items(edition_id,story_version_id,position,read_also) VALUES ($1,$2,$3,$4)',
          [6, vid, i + 1, JSON.stringify(item.read_also ?? [])],
        );
      }
    }
  }

  // Older stories (>48h) to exercise "Important (last 2 days)" and pre-004 stories without region/country/reading.
  const fourDaysAgo = new Date(now - 96 * 3600000).toISOString();
  const threeDaysAgo = new Date(now - 72 * 3600000).toISOString();
  const {
    rows: [{ id: oldBigId }],
  } = await db.query(
    `INSERT INTO stories(category,importance,headline,country,world_region)
     VALUES ('world',10,'Older major trade accord from four days ago','Norland','europe') RETURNING id`,
  );
  await db.query('SELECT save_story_versions_with_source($1)', [
    JSON.stringify([
      {
        story_id: oldBigId,
        content_en: {
          headline: 'Older major trade accord from four days ago',
          what_happened: 'Ministers signed a four-day-old regional shipping accord.',
          reading: null,
        },
        content_ur: {
          headline: 'چار روز قبل طے پانے والا علاقائی تجارتی معاہدہ',
          what_happened: 'وزراء نے چار روز قبل علاقائی بحری تجارت کے معاہدے پر دستخط کیے۔',
          reading: null,
        },
        is_ai: true,
        image_url: null,
        published_at: fourDaysAgo,
        sources: [
          {
            source_name: 'Harbour Post',
            title: 'Old accord',
            url: 'https://example.org/old-big',
            label: null,
          },
        ],
      },
    ]),
  ]);

  const {
    rows: [{ id: legacyId }],
  } = await db.query(
    `INSERT INTO stories(category,importance,headline,country,world_region)
     VALUES ('world',7,'Early archive dispatch without region metadata',NULL,NULL) RETURNING id`,
  );
  await db.query('SELECT save_story_versions_with_source($1)', [
    JSON.stringify([
      {
        story_id: legacyId,
        content_en: {
          headline: 'Early archive dispatch without region metadata',
          what_happened: 'An older story saved before country and region fields were added.',
        },
        content_ur: {
          headline: 'خطے کی معلومات کے بغیر پرانی محفوظ خبر',
          what_happened: 'یہ پرانی خبر ملک اور خطے کے خانے شامل ہونے سے پہلے محفوظ کی گئی تھی۔',
        },
        is_ai: true,
        image_url: null,
        published_at: threeDaysAgo,
        sources: [
          {
            source_name: 'Bay News',
            title: 'Archive dispatch',
            url: 'https://example.org/legacy',
            label: null,
          },
        ],
      },
    ]),
  ]);

  // A joined story pointing to lead story 51.
  await db.query(
    `INSERT INTO stories(category,importance,status,headline,merged_into)
     VALUES ('pakistan',7,'closed','Joined coastal train notice',51)`,
  );

  await db.exec('UPDATE story_versions SET created_at = published_at');
  await seedHeadlines(db);
}

/** Links to restricted sources, for the Headlines page. */
export async function seedHeadlines(db) {
  await db.exec(`
 INSERT INTO sources(id,name,feed_url,language,region,category_hint,ai_mode,enabled,show_summary,ownership)
 VALUES ('bay','Bay Dispatch','https://example.org/bay','en','europe','world','headline_only',true,true,null),
 ('hill','Hill Post','https://example.org/hill','ur','pakistan','pakistan','headline_only',true,false,null),
 ('crescent','Crescent Wire','https://example.org/crescent','en','middle-east','world','headline_only',true,true,'state'),
 ('muted','Muted Gazette','https://example.org/muted','en','europe','world','headline_only',false,true,null);
 INSERT INTO articles(source_id,original_url,canonical_url,title,title_norm,snippet,language,published_at)
 VALUES
 ('bay','https://example.org/garden','https://example.org/garden','Garden gate reopens after repairs','garden gate reopens after repairs','The gates open at noon on Saturday.','en',now() - interval '1 hour'),
 ('bay','https://example.org/garden-dup','https://example.org/garden-dup','Garden gate reopens after repairs','garden gate reopens after repairs','Duplicate mirror of the same notice.','en',now() - interval '2 hours'),
 ('hill','https://example.org/river','https://example.org/river','دریا کے کنارے نیا راستہ کھل گیا','دریا کے کنارے نیا راستہ کھل گیا','The path opens at dawn.','ur',now() - interval '2 hours'),
 ('bay','https://example.org/library','https://example.org/library','Harbour library opens a new reading room','harbour library opens a new reading room','The reading room overlooks the pier.','en',now() - interval '3 hours'),
 ('hill','https://example.org/market','https://example.org/market','ہفتہ وار بازار کی نئی جگہ کا اعلان','ہفتہ وار بازار کی نئی جگہ کا اعلان','Market moves near the canal.','ur',now() - interval '4 hours'),
 ('crescent','https://example.org/cranes','https://example.org/cranes','Port cranes switch to shore power','port cranes switch to shore power','Electric connections cut dockside diesel use.','en',now() - interval '3 hours'),
 ('bay','https://example.org/old-bridge','https://example.org/old-bridge','Old harbour bridge inspection notice','old harbour bridge inspection notice','Published three days ago.','en',now() - interval '72 hours'),
 ('muted','https://example.org/muted-item','https://example.org/muted-item','Switched off source headline stays hidden','switched off source headline stays hidden','Disabled source summary.','en',now() - interval '1 hour');
 -- Cards on Today and World, as the news system checks them. The second garden notice repeats
 -- the first one, so it is no card.
 UPDATE sources SET web_card = 'Bay' WHERE id = 'bay';
 UPDATE sources SET web_card = 'Hill' WHERE id = 'hill';
 UPDATE sources SET web_card = 'Muted' WHERE id = 'muted';
 INSERT INTO headline_checks (article_id, shown)
 SELECT a.id, a.canonical_url <> 'https://example.org/garden-dup'
 FROM articles a
 WHERE a.source_id IN ('bay', 'hill', 'muted');`);
}
