// 60 invented stories for "npm run demo:real". They are as uneven as real news: long and short texts,
// missing pictures and single languages. People, places, companies and events do not exist.
// hours = published this many hours ago. text: [headline, summary, why it matters (optional)].
const pk = (topic) => ({ category: 'pakistan', country: 'Pakistan', region: null, topic });
const world = (country, region) => ({ category: 'world', country, region, topic: null });
const other = (category, country = 'Pakistan') => ({
  category,
  country,
  region: null,
  topic: null,
});

export const realStories = [
  // Pakistan: 30
  {
    ...pk('national'),
    importance: 9,
    hours: 2.2,
    pic: 'dam',
    sources: 3,
    en: [
      'Parliament approves water-sharing law after nine years of talks between the provinces',
      'The lower house passed the bill by 214 votes to 61 late on Tuesday night. It sets fixed shares for dry years and creates an independent office that will measure the flow at eleven points on the river every hour. Water Minister Dr. S.K. Marwan said the first public figures would appear in March. Two parties from the southern delta voted against the bill, saying the minimum flow to the sea was still too low. The upper house is expected to vote within ten days.',
      'About 30 million farmers depend on canals that have been shared by yearly bargaining since 2017.',
    ],
    ur: [
      'صوبوں کے درمیان نو سال کی بات چیت کے بعد پارلیمنٹ نے پانی کی تقسیم کا قانون منظور کر لیا',
      'ایوان زیریں نے منگل کی رات بل 61 کے مقابلے میں 214 ووٹوں سے منظور کیا۔ اس میں خشک سالوں کے لیے مقررہ حصے طے کیے گئے ہیں اور ایک آزاد دفتر دریا پر گیارہ مقامات پر ہر گھنٹے بہاؤ ناپے گا۔ وزیر آبی وسائل ڈاکٹر ایس کے مروان نے کہا کہ پہلے اعداد و شمار مارچ میں جاری ہوں گے۔ جنوبی ڈیلٹا کی دو جماعتوں نے بل کی مخالفت کی۔',
      'تقریباً تین کروڑ کسان ان نہروں پر انحصار کرتے ہیں جن کا پانی 2017 سے ہر سال سودے بازی سے تقسیم ہوتا رہا ہے۔',
    ],
  },
  {
    ...pk('economy'),
    importance: 9,
    hours: 3.6,
    pic: 'market',
    sources: 4,
    en: [
      'Power sector debt crosses Rs. 1.7 trillion again as winter bills go unpaid',
      'The debt has crossed Rs. 1.7 trillion again, reaching Rs. 1.72 trillion at the end of November. Officials blame unpaid bills from public offices and a weaker currency. The energy committee will discuss a new payment plan on Friday.',
    ],
    ur: [
      'سردیوں کے بل ادا نہ ہونے سے بجلی کے شعبے کا قرض پھر 1.7 کھرب روپے سے بڑھ گیا',
      'نومبر کے آخر میں قرض 1.72 کھرب روپے تک پہنچ گیا۔ حکام سرکاری دفاتر کے واجبات اور کمزور کرنسی کو اس کی وجہ بتاتے ہیں۔ توانائی کمیٹی جمعہ کو ادائیگی کے نئے منصوبے پر غور کرے گی۔',
    ],
  },
  {
    ...pk('security'),
    importance: 8,
    hours: 1.1,
    pic: 'mountain',
    sources: 2,
    en: [
      'Rescue teams reach all 43 travellers trapped by snow on the Zarin Pass',
      'The last group was brought down shortly before noon. Everyone is safe, and four people are being treated for cold injuries. The pass stays closed until Thursday.',
    ],
    ur: [
      'درہ زرین پر برف میں پھنسے تمام 43 مسافروں تک امدادی ٹیمیں پہنچ گئیں',
      'آخری گروپ کو دوپہر سے کچھ پہلے نیچے لایا گیا۔ سب محفوظ ہیں اور چار افراد کا علاج جاری ہے۔ درہ جمعرات تک بند رہے گا۔',
    ],
  },
  {
    ...pk('courts'),
    importance: 8,
    hours: 5.4,
    pic: null,
    sources: 2,
    en: [
      'Supreme Court orders all district courts to publish daily case lists online',
      'The three-member bench gave the registrars 60 days. Lawyers told the court that people often travel for hours only to learn that their hearing was postponed. The order also asks for text messages in both languages.',
    ],
    ur: [
      'سپریم کورٹ کا تمام ضلعی عدالتوں کو روزانہ مقدمات کی فہرست آن لائن جاری کرنے کا حکم',
      'تین رکنی بینچ نے رجسٹراروں کو 60 دن کی مہلت دی۔ وکلا نے بتایا کہ لوگ گھنٹوں سفر کے بعد جان پاتے ہیں کہ سماعت ملتوی ہو چکی ہے۔',
    ],
  },
  {
    ...pk('provincial'),
    importance: 7,
    hours: 0.6,
    pic: 'library',
    sources: 1,
    en: ['Mehrabad reopens 212 village schools', 'Classes start on Monday.'],
    ur: ['مہر آباد میں 212 دیہی اسکول دوبارہ کھل گئے', 'کلاسیں پیر سے شروع ہوں گی۔'],
  },
  {
    ...pk('national'),
    importance: 7,
    hours: 4.1,
    pic: 'trainb',
    sources: 2,
    en: [
      'Railways put twelve repaired engines back on the main line before the holiday rush',
      'The engines had been out of service for up to six years. Workshops in Gulport rebuilt them with local parts, which cost about a third of new imports. The railways expect 1.4 million passengers in the first week of January and have added two night trains in each direction. Tickets for the extra trains went on sale this morning at 38 stations.',
    ],
    ur: [
      'چھٹیوں کے رش سے پہلے ریلوے نے بارہ مرمت شدہ انجن مین لائن پر واپس لگا دیے',
      'یہ انجن چھ سال تک بند رہے تھے۔ گل پورٹ کی ورکشاپوں نے انہیں مقامی پرزوں سے دوبارہ تیار کیا، جن کی لاگت نئے درآمدی انجنوں کی ایک تہائی ہے۔ ہر سمت میں رات کی دو اضافی ٹرینیں بھی چلائی جائیں گی۔',
    ],
  },
  {
    ...pk('economy'),
    importance: 7,
    hours: 6.8,
    pic: 'field',
    sources: 2,
    en: [
      'Wheat growers get a guaranteed price for the first time since 2023',
      'The support price is Rs. 3,900 for 40 kilograms. It applies to farms of up to 25 acres. Buying centres open on 15 April.',
    ],
    ur: [
      'گندم کے کاشتکاروں کے لیے 2023 کے بعد پہلی بار امدادی قیمت مقرر',
      'امدادی قیمت 3,900 روپے فی 40 کلوگرام ہوگی۔ یہ 25 ایکڑ تک کی زمینوں کے لیے ہے۔ خریداری مراکز 15 اپریل کو کھلیں گے۔',
    ],
  },
  {
    ...pk('provincial'),
    importance: 7,
    hours: 7.5,
    pic: 'lake',
    sources: 1,
    en: null,
    ur: [
      'نور بے کی جھیل میں آلودہ پانی چھوڑنے پر نو کارخانوں کو بند کرنے کا حکم، ماہی گیروں کو معاوضہ دینے کی ہدایت',
      'صوبائی ماحولیاتی ادارے نے کہا کہ کارخانوں کو تین بار خبردار کیا گیا تھا۔ جھیل پر تقریباً چار ہزار ماہی گیر خاندانوں کا گزارا ہے۔ کارخانے صفائی کے آلات لگانے کے بعد ہی دوبارہ کھل سکیں گے۔',
    ],
  },
  {
    ...pk('security'),
    importance: 6,
    hours: 2.9,
    pic: null,
    sources: 1,
    en: [
      'Fog closes three motorway sections until mid-morning',
      'Police asked drivers to use the old national road and to keep their fog lights on.',
    ],
    ur: [
      'دھند کے باعث موٹروے کے تین حصے صبح تک بند',
      'پولیس نے ڈرائیوروں کو پرانی قومی شاہراہ استعمال کرنے کا مشورہ دیا ہے۔',
    ],
  },
  {
    ...pk('national'),
    importance: 6,
    hours: 8.2,
    pic: 'clinic',
    sources: 2,
    en: [
      'New vaccine drive will reach 9 million children in 61 districts by the end of January',
      'Health workers will go from door to door for five days. Dr. Hina Sarwari, who leads the programme, said that refusals fell by half after local teachers joined the teams. Mobile clinics will visit the remaining mountain villages in February.',
    ],
    ur: [
      'جنوری کے آخر تک 61 اضلاع میں 90 لاکھ بچوں کو حفاظتی ٹیکے لگانے کی نئی مہم',
      'محکمہ صحت کے کارکن پانچ دن گھر گھر جائیں گے۔ پروگرام کی سربراہ ڈاکٹر حنا سروری نے کہا کہ مقامی اساتذہ کی شمولیت سے انکار کے واقعات آدھے رہ گئے ہیں۔',
    ],
  },
  {
    ...pk('courts'),
    importance: 6,
    hours: 10.3,
    pic: null,
    sources: 1,
    isAi: false,
    en: [
      'Tribunal clears the way for a second bridge at Roshanpur',
      'Judges rejected the last of four objections. Residents of the old quarter had feared that heavy traffic would damage a row of 19th century houses near the northern ramp. The city must now build a noise wall and close the street to trucks at night. Work can begin in the spring, and the bridge should open in 2029.',
    ],
    ur: [
      'ٹریبونل نے روشن پور میں دوسرے پل کی راہ ہموار کر دی',
      'ججوں نے چار میں سے آخری اعتراض بھی مسترد کر دیا۔ کام بہار میں شروع ہو سکتا ہے۔',
    ],
  },
  {
    ...pk('economy'),
    importance: 6,
    hours: 3.1,
    pic: 'ferry',
    sources: 1,
    en: [
      'Gulport handles its largest ship so far',
      'The vessel is 366 metres long and carries 13,200 containers. It leaves again on Wednesday night.',
    ],
    ur: [
      'گل پورٹ پر اب تک کا سب سے بڑا جہاز لنگر انداز',
      'جہاز 366 میٹر لمبا ہے اور اس پر 13,200 کنٹینر ہیں۔',
    ],
  },
  {
    ...pk('national'),
    importance: 6,
    hours: 11.7,
    pic: 'city',
    sources: 2,
    en: [
      'Census office corrects population of four cities after a counting error',
      'About 310,000 people were counted twice in new housing areas. The change does not affect the number of seats in parliament.',
    ],
    ur: [
      'گنتی میں غلطی کے بعد مردم شماری دفتر نے چار شہروں کی آبادی درست کر دی',
      'نئی آبادیوں میں تقریباً تین لاکھ دس ہزار افراد دو بار گنے گئے تھے۔ اس سے پارلیمان کی نشستوں پر فرق نہیں پڑے گا۔',
    ],
  },
  {
    ...pk('provincial'),
    importance: 6,
    hours: 1.8,
    pic: 'solarb',
    sources: 1,
    en: [
      'Farm cooperative near Sahilpur sells solar power to the grid',
      'The 48 members earned Rs. 2.3 million in the first quarter. They plan to add storage batteries next summer.',
    ],
    ur: null,
  },
  {
    ...pk('national'),
    importance: 5,
    hours: 5.9,
    pic: null,
    sources: 1,
    en: [
      'Passport offices to open on Saturdays',
      'The longer hours start on 9 January in 22 cities.',
    ],
    ur: ['پاسپورٹ دفاتر ہفتے کو بھی کھلیں گے', 'نئے اوقات 9 جنوری سے 22 شہروں میں نافذ ہوں گے۔'],
  },
  {
    ...pk('security'),
    importance: 5,
    hours: 12.6,
    pic: 'mountainb',
    sources: 1,
    en: [
      'Border market at Khushal Gate opens three days a week',
      'Traders on both sides may sell fruit, cloth and tools without customs forms up to a value of Rs. 50,000. The market was closed for 14 months after a dispute about parking and security checks. Elders from both sides will meet every month to solve complaints.',
    ],
    ur: [
      'خوشحال گیٹ کی سرحدی منڈی ہفتے میں تین دن کھلے گی',
      'دونوں طرف کے تاجر 50 ہزار روپے تک کا سامان بغیر کسٹم فارم کے بیچ سکیں گے۔',
    ],
  },
  {
    ...pk('provincial'),
    importance: 5,
    hours: 6.2,
    pic: 'libraryb',
    sources: 1,
    en: [
      'Old post office in Nahrabad becomes a public library',
      'It holds 40,000 books, and half of them are for children.',
    ],
    ur: [
      'نہر آباد کا پرانا ڈاک خانہ عوامی لائبریری بن گیا',
      'یہاں 40 ہزار کتابیں ہیں، جن میں سے آدھی بچوں کے لیے ہیں۔',
    ],
  },
  {
    ...pk('economy'),
    importance: 5,
    hours: 13.4,
    pic: null,
    sources: 2,
    en: [
      'Fuel prices stay the same for the next two weeks',
      'Petrol remains at Rs. 251 a litre. The next review is on 15 January.',
    ],
    ur: ['اگلے دو ہفتوں کے لیے ایندھن کی قیمتیں برقرار', 'پیٹرول 251 روپے فی لیٹر رہے گا۔'],
  },
  {
    ...pk('national'),
    importance: 5,
    hours: 7.9,
    pic: 'fieldc',
    sources: 1,
    en: [
      'Meteorologists expect a dry January in the south and heavy snow in the northern valleys',
      'Reservoirs are 58 percent full, which is close to the average of the last ten years. The weather office advises farmers in the south to delay the second watering of wheat by a week. In the north, people should store food and medicine for several days.',
    ],
    ur: [
      'جنوب میں خشک جنوری اور شمالی وادیوں میں شدید برف باری کی پیش گوئی',
      'آبی ذخائر 58 فیصد بھرے ہوئے ہیں، جو دس سالہ اوسط کے قریب ہے۔ محکمہ موسمیات نے جنوب کے کسانوں کو گندم کا دوسرا پانی ایک ہفتہ مؤخر کرنے کا مشورہ دیا ہے۔',
    ],
  },
  {
    ...pk('courts'),
    importance: 5,
    hours: 15.1,
    pic: null,
    sources: 1,
    en: null,
    ur: [
      'خاندانی عدالتوں میں ویڈیو کے ذریعے سماعت کی اجازت',
      'یہ سہولت پہلے چھ ماہ تجرباتی طور پر دس اضلاع میں دستیاب ہوگی۔',
    ],
  },
  {
    ...pk('provincial'),
    importance: 5,
    hours: 0.9,
    pic: 'missing',
    sources: 1,
    en: [
      'Bus drivers in Mehrabad end their strike',
      'They will receive overtime pay from February. Buses run normally again from Wednesday morning.',
    ],
    ur: [
      'مہر آباد میں بس ڈرائیوروں کی ہڑتال ختم',
      'فروری سے اوور ٹائم ملے گا۔ بدھ کی صبح سے بسیں معمول کے مطابق چلیں گی۔',
    ],
  },
  {
    ...pk('national'),
    importance: 4,
    hours: 9.4,
    pic: 'cityb',
    sources: 1,
    en: [
      'Eleven cities agree on one emergency number',
      'Callers will reach police, fire and ambulance services through 115.',
    ],
    ur: [
      'گیارہ شہروں میں ہنگامی مدد کے لیے ایک ہی نمبر',
      '115 پر پولیس، فائر بریگیڈ اور ایمبولینس دستیاب ہوں گی۔',
    ],
  },
  {
    ...pk('provincial'),
    importance: 4,
    hours: 14.2,
    pic: null,
    sources: 1,
    en: [
      'Repair work closes the Noor Bay promenade for a month',
      'Waves damaged 300 metres of the sea wall in November.',
    ],
    ur: null,
  },
  {
    ...pk('economy'),
    importance: 4,
    hours: 16.8,
    pic: 'marketb',
    sources: 1,
    en: [
      'Carpet makers from Roshanpur win back buyers with a label that names every weaver',
      'Each carpet carries a small code with the name of the weaver and the number of days of work. Orders rose by a fifth in one year.',
    ],
    ur: [
      'ہر جولاہے کے نام والے لیبل سے روشن پور کے قالین پھر مقبول',
      'ایک سال میں آرڈر پانچواں حصہ بڑھ گئے۔',
    ],
  },
  {
    ...pk('national'),
    importance: 4,
    hours: 18.3,
    pic: null,
    sources: 1,
    en: ['Teachers may apply for transfers online', 'The portal opens on 5 January.'],
    ur: ['اساتذہ اب تبادلے کی درخواست آن لائن دے سکیں گے', 'پورٹل 5 جنوری کو کھلے گا۔'],
  },
  {
    ...pk('security'),
    importance: 4,
    hours: 19.5,
    pic: null,
    sources: 1,
    en: [
      'Coast guard finds missing fishing boat with all six men on board',
      'The engine had failed two days earlier, and the crew had food for one more day.',
    ],
    ur: ['لاپتہ کشتی مل گئی، عملے کے چھ افراد محفوظ', 'کشتی کا انجن دو دن پہلے خراب ہو گیا تھا۔'],
  },
  {
    ...pk('provincial'),
    importance: 4,
    hours: 20.4,
    pic: 'lakeb',
    sources: 1,
    en: [
      'Volunteers count 41,000 winter birds on the Sahilpur wetlands',
      'That is 6,000 more than last year. The rare white-headed duck was seen twice.',
    ],
    ur: [
      'ساحل پور کی جھیلوں پر 41 ہزار سرمائی پرندے شمار',
      'یہ تعداد گزشتہ سال سے چھ ہزار زیادہ ہے۔',
    ],
  },
  {
    ...pk('courts'),
    importance: 4,
    hours: 21.7,
    pic: null,
    sources: 1,
    en: [
      'Court fines two builders for blocking a public path',
      'They must reopen it within a week.',
    ],
    ur: ['عوامی راستہ بند کرنے پر دو ٹھیکیداروں کو جرمانہ', 'راستہ ایک ہفتے میں کھولنا ہوگا۔'],
  },
  {
    ...pk('national'),
    importance: 3,
    hours: 22.6,
    pic: null,
    sources: 1,
    en: [
      'Stamp honours the first woman engineer of the canal office',
      'It goes on sale on Friday.',
    ],
    ur: ['محکمہ انہار کی پہلی خاتون انجینئر کے نام یادگاری ٹکٹ', 'ٹکٹ جمعہ سے دستیاب ہوگا۔'],
  },
  {
    ...pk('provincial'),
    importance: 3,
    hours: 23.5,
    pic: 'trainc',
    sources: 1,
    en: [
      'Museum tram returns to the streets of Gulport on Sundays',
      'The ride is free for children under twelve.',
    ],
    ur: [
      'گل پورٹ کی سڑکوں پر اتوار کو پرانی ٹرام کی واپسی',
      'بارہ سال سے کم عمر بچوں کے لیے سفر مفت ہے۔',
    ],
  },

  // World: 12
  {
    ...world('Taldor', 'middle-east'),
    importance: 9,
    hours: 1.4,
    pic: 'cityc',
    sources: 4,
    en: [
      'Taldor and Kharim agree to a 60-day ceasefire and an exchange of prisoners',
      'The agreement starts at midnight. Both sides will pull heavy weapons back by 20 kilometres, and 180 prisoners will go home in the first week. Envoy J.D. Halloran, who led the talks for eleven days, called it a beginning and not a peace treaty. Aid groups hope to send 400 trucks to the border towns before the weekend.',
    ],
    ur: [
      'تلدور اور خارم کا 60 دن کی جنگ بندی اور قیدیوں کے تبادلے پر اتفاق',
      'معاہدہ آدھی رات سے نافذ ہوگا۔ دونوں فریق بھاری ہتھیار 20 کلومیٹر پیچھے ہٹائیں گے اور پہلے ہفتے میں 180 قیدی گھر واپس جائیں گے۔ امدادی تنظیمیں ہفتے کے آخر سے پہلے 400 ٹرک بھیجنے کی امید رکھتی ہیں۔',
    ],
  },
  {
    ...world('Norland', 'europe'),
    importance: 8,
    hours: 4.7,
    pic: null,
    sources: 3,
    en: [
      'Norland votes to stay in the northern trade union by a narrow margin',
      'With all votes counted, 51.3 percent chose to stay. Turnout was the highest in 40 years. The prime minister promised to listen to the regions that voted to leave.',
    ],
    ur: [
      'نورلینڈ کا معمولی اکثریت سے شمالی تجارتی اتحاد میں رہنے کا فیصلہ',
      'تمام ووٹوں کی گنتی کے بعد 51.3 فیصد نے اتحاد میں رہنے کی حمایت کی۔ ٹرن آؤٹ چالیس سال میں سب سے زیادہ رہا۔',
    ],
  },
  {
    ...world('Sundara', 'south-asia'),
    importance: 8,
    hours: 2.5,
    pic: 'ferryb',
    sources: 2,
    en: [
      'Cyclone Mira weakens after reaching the coast of Sundara, but 200,000 people remain in shelters',
      'Wind speeds fell from 165 to 90 kilometres an hour overnight. Power is still out in eleven coastal towns, and the main airport stays closed until Thursday morning. The government says early warnings and new shelters saved many lives.',
    ],
    ur: [
      'سمندری طوفان میرا سندرا کے ساحل سے ٹکرا کر کمزور، دو لاکھ افراد اب بھی پناہ گاہوں میں',
      'رات کے دوران ہوا کی رفتار 165 سے کم ہو کر 90 کلومیٹر فی گھنٹہ رہ گئی۔ گیارہ ساحلی قصبوں میں بجلی بند ہے۔',
    ],
  },
  {
    ...world('Belavia', 'russia-ukraine'),
    importance: 7,
    hours: 6.5,
    pic: 'trainb',
    sources: 2,
    en: [
      'Belavia reopens its western rail border after eight months',
      'Freight trains cross first. Passenger trains follow in February.',
    ],
    ur: [
      'بیلاویا نے آٹھ ماہ بعد مغربی ریلوے سرحد کھول دی',
      'پہلے مال گاڑیاں گزریں گی۔ مسافر ٹرینیں فروری میں چلیں گی۔',
    ],
  },
  {
    ...world('Verona Bay', 'americas'),
    importance: 7,
    hours: 8.6,
    pic: 'cityb',
    sources: 2,
    en: [
      'Senate in Verona Bay blocks the budget and offices may close on Friday',
      'Senators rejected the plan by 52 votes to 48. Around 600,000 public workers would have to stay at home without pay. Hospitals, airports and the border police would keep working. Leaders of both parties will meet again on Wednesday evening, and a short extension until 20 January is the most likely result.',
    ],
    ur: null,
  },
  {
    ...world('Qamar', 'africa'),
    importance: 7,
    hours: 3.3,
    pic: 'field',
    sources: 1,
    en: [
      'Qamar declares the end of its cholera outbreak',
      'No new case has been reported for 42 days. Clean water stations will stay open.',
    ],
    ur: [
      'قمر میں ہیضے کی وبا کے خاتمے کا اعلان',
      '42 دن سے کوئی نیا مریض سامنے نہیں آیا۔ صاف پانی کے مراکز کھلے رہیں گے۔',
    ],
  },
  {
    ...world('Hanzhou Islands', 'china-east-asia'),
    importance: 6,
    hours: 9.8,
    pic: null,
    sources: 2,
    en: [
      'Ministers from nine Pacific states sign a treaty to protect deep-sea fishing grounds',
      'The treaty bans nets longer than two kilometres. It also creates a shared patrol with three ships and one aircraft.',
    ],
    ur: [
      'بحرالکاہل کے نو ملکوں کا گہرے سمندر کی مچھلیوں کے تحفظ کا معاہدہ',
      'معاہدے کے تحت دو کلومیٹر سے لمبے جالوں پر پابندی ہوگی۔',
    ],
  },
  {
    ...world('Kharim', 'middle-east'),
    importance: 6,
    hours: 11.2,
    pic: 'solar',
    sources: 1,
    stateSource: true,
    en: ['Kharim opens the largest solar park in the region', 'It can supply 900,000 homes.'],
    ur: ['خارم میں خطے کا سب سے بڑا شمسی پارک کھل گیا', 'یہ نو لاکھ گھروں کو بجلی دے سکتا ہے۔'],
  },
  {
    ...world('Norland', 'europe'),
    importance: 5,
    hours: 14.9,
    pic: 'mountainc',
    sources: 1,
    en: [
      'Glacier in Norland lost a record nine metres in one year',
      'Scientists have measured it since 1931. They expect the lower part to disappear within 25 years.',
    ],
    ur: [
      'نورلینڈ کا گلیشیئر ایک سال میں ریکارڈ نو میٹر گھٹ گیا',
      'سائنس دان 1931 سے اس کی پیمائش کر رہے ہیں۔',
    ],
  },
  {
    ...world('Sundara', 'south-asia'),
    importance: 5,
    hours: 17.6,
    pic: null,
    sources: 1,
    en: null,
    ur: [
      'سندرا میں ٹیکسٹائل مزدوروں کی کم از کم اجرت میں 12 فیصد اضافہ',
      'نئی اجرت یکم فروری سے نافذ ہوگی۔ مالکان نے فیصلے کے خلاف اپیل کا اعلان کیا ہے۔',
    ],
  },
  {
    ...world('Verona Bay', 'americas'),
    importance: 5,
    hours: 20.9,
    pic: null,
    sources: 1,
    en: [
      'Wildfire near the capital of Verona Bay is under control',
      'About 3,000 people may return home.',
    ],
    ur: [
      'ویرونا بے کے دارالحکومت کے قریب جنگل کی آگ پر قابو',
      'تقریباً تین ہزار افراد گھروں کو لوٹ سکتے ہیں۔',
    ],
  },
  {
    ...world(null, null),
    importance: 4,
    hours: 22.1,
    pic: 'lakec',
    sources: 1,
    en: ['Researchers map 1,300 unknown springs under the ocean', 'The survey took four years.'],
    ur: ['سمندر کی تہہ میں 1,300 نامعلوم چشموں کا نقشہ تیار', 'یہ سروے چار سال میں مکمل ہوا۔'],
  },

  // Business: 7
  {
    ...other('business'),
    importance: 8,
    hours: 2.7,
    pic: 'marketb',
    sources: 3,
    en: [
      'Central bank cuts its main rate to 10.5 percent',
      'It is the fourth cut in a row. The bank expects inflation between 5 and 7 percent next year. Exporters welcomed the decision, while savers will earn less.',
    ],
    ur: [
      'مرکزی بینک نے بنیادی شرح سود 10.5 فیصد کر دی',
      'یہ مسلسل چوتھی کمی ہے۔ بینک کو اگلے سال مہنگائی 5 سے 7 فیصد کے درمیان رہنے کی توقع ہے۔',
    ],
  },
  {
    ...other('business'),
    importance: 7,
    hours: 5.1,
    pic: null,
    sources: 2,
    en: [
      'Stock market closes above 120,000 points for the first time',
      'Banks and cement makers gained most.',
    ],
    ur: [
      'اسٹاک مارکیٹ پہلی بار ایک لاکھ 20 ہزار پوائنٹس سے اوپر بند',
      'بینکوں اور سیمنٹ کمپنیوں کے حصص میں سب سے زیادہ اضافہ ہوا۔',
    ],
  },
  {
    ...other('business', 'Norland'),
    importance: 6,
    hours: 7.2,
    pic: 'ferry',
    sources: 1,
    en: [
      'Shipping line Halvor & Sons orders 14 ships that can run on methanol',
      'The order is worth $2.1 billion. The first ship should sail in 2028, and it will use normal fuel until enough methanol is available. The company wants to cut its emissions by half within ten years, but environmental groups say the plan depends on fuel that hardly exists today.',
    ],
    ur: [
      'جہاز راں کمپنی کا میتھانول سے چلنے والے 14 جہازوں کا آرڈر',
      'آرڈر کی مالیت 2.1 ارب ڈالر ہے۔ پہلا جہاز 2028 میں روانہ ہوگا۔',
    ],
  },
  {
    ...other('business'),
    importance: 6,
    hours: 10.8,
    pic: 'fieldb',
    sources: 1,
    en: [
      'Rice exports reach a five-year high',
      'New buyers in Africa took a third of the harvest.',
    ],
    ur: [
      'چاول کی برآمدات پانچ سال کی بلند ترین سطح پر',
      'ایک تہائی فصل افریقہ کے نئے خریداروں نے لی۔',
    ],
  },
  {
    ...other('business'),
    importance: 5,
    hours: 12.2,
    pic: null,
    sources: 1,
    en: [
      'Three airlines share one ticket for domestic flights',
      'Passengers can change to the next free plane.',
    ],
    ur: [
      'اندرون ملک پروازوں کے لیے تین ایئرلائنوں کا مشترکہ ٹکٹ',
      'مسافر اگلی دستیاب پرواز لے سکیں گے۔',
    ],
  },
  {
    ...other('business'),
    importance: 4,
    hours: 17.1,
    pic: 'market',
    sources: 1,
    en: [
      'Small shops may accept card payments without a fee until June',
      'The offer is for shops with sales below Rs. 5 million a year.',
    ],
    ur: [
      'چھوٹی دکانوں کے لیے جون تک کارڈ سے ادائیگی مفت',
      'یہ سہولت سالانہ 50 لاکھ روپے سے کم فروخت والی دکانوں کے لیے ہے۔',
    ],
  },
  {
    ...other('business'),
    importance: 4,
    hours: 21.2,
    pic: null,
    sources: 1,
    en: ['Glass maker brings back returnable bottles', 'Customers get Rs. 20 for each bottle.'],
    ur: null,
  },

  // Technology: 6
  {
    ...other('technology'),
    importance: 7,
    hours: 3.9,
    pic: 'cityc',
    sources: 2,
    en: [
      'New undersea cable doubles internet capacity and shortens repair times',
      'The cable is 8,400 kilometres long and lands at two different beaches, so one broken line no longer slows down the whole country. Providers will switch over during January.',
    ],
    ur: [
      'نئی زیر سمندر کیبل سے انٹرنیٹ کی گنجائش دگنی',
      'کیبل 8,400 کلومیٹر لمبی ہے اور دو مختلف ساحلوں سے جڑتی ہے۔ کمپنیاں جنوری میں اس پر منتقل ہوں گی۔',
    ],
  },
  {
    ...other('technology', 'Norland'),
    importance: 6,
    hours: 6.1,
    pic: null,
    sources: 1,
    en: [
      'Battery made from sea salt passes its first winter test',
      'It kept 91 percent of its charge at minus 20 degrees.',
    ],
    ur: [
      'سمندری نمک سے بنی بیٹری سردی کے پہلے امتحان میں کامیاب',
      'منفی 20 ڈگری پر بھی 91 فیصد چارج برقرار رہا۔',
    ],
  },
  {
    ...other('technology'),
    importance: 6,
    hours: 8.8,
    pic: 'clinic',
    sources: 1,
    en: [
      'Students build a hearing aid for less than Rs. 9,000',
      'It uses parts from old phones. Two hospitals will test it with 150 patients. The students want to publish the plans so that others can build it too.',
    ],
    ur: [
      'طلبہ نے 9 ہزار روپے سے کم میں سننے کا آلہ بنا لیا',
      'اس میں پرانے فونوں کے پرزے استعمال ہوئے ہیں۔ دو اسپتال 150 مریضوں پر اس کی جانچ کریں گے۔',
    ],
  },
  {
    ...other('technology'),
    importance: 5,
    hours: 13.8,
    pic: 'solarc',
    sources: 1,
    en: ['City buses share their live position with everyone', 'The data is free for all apps.'],
    ur: [
      'شہر کی بسوں کا براہ راست مقام اب سب کے لیے دستیاب',
      'یہ معلومات تمام ایپس کے لیے مفت ہیں۔',
    ],
  },
  {
    ...other('technology', 'Taldor'),
    importance: 4,
    hours: 18.8,
    pic: null,
    sources: 1,
    en: [
      'Satellite the size of a shoebox sends its first pictures',
      'It will watch crops and rivers.',
    ],
    ur: ['جوتے کے ڈبے جتنے سیٹلائٹ نے پہلی تصاویر بھیج دیں', 'یہ فصلوں اور دریاؤں پر نظر رکھے گا۔'],
  },
  {
    ...other('technology'),
    importance: 4,
    hours: 22.9,
    pic: null,
    sources: 1,
    en: ['Phone makers promise seven years of updates', 'The rule starts in March.'],
    ur: ['فون کمپنیوں کا سات سال تک اپ ڈیٹ دینے کا وعدہ', 'یہ اصول مارچ سے نافذ ہوگا۔'],
  },

  // Sport: 4
  {
    ...other('sport'),
    importance: 7,
    hours: 1.6,
    pic: 'stadium',
    sources: 2,
    en: [
      'Mehrabad Falcons win the national final with six runs from the last ball',
      'Captain Bilal Qadri needed five and hit the ball over the long boundary. The Falcons had lost three wickets in the previous two overs. It is their first title in 17 years.',
    ],
    ur: [
      'آخری گیند پر چھکا، مہر آباد فالکنز نے قومی فائنل جیت لیا',
      'کپتان بلال قادری کو پانچ رنز درکار تھے اور انہوں نے گیند باؤنڈری سے باہر پھینک دی۔ یہ 17 سال میں ٹیم کا پہلا اعزاز ہے۔',
    ],
  },
  {
    ...other('sport'),
    importance: 5,
    hours: 7.0,
    pic: null,
    sources: 1,
    en: ['Two women qualify for the winter games', 'Both train on the slopes above Zarin.'],
    ur: ['سرمائی کھیلوں کے لیے دو خواتین کا انتخاب', 'دونوں زرین کی ڈھلوانوں پر تربیت کرتی ہیں۔'],
  },
  {
    ...other('sport', 'Sundara'),
    importance: 5,
    hours: 16.2,
    pic: 'stadiumb',
    sources: 1,
    en: [
      'Hockey team flies to Sundara for five matches after a break of twelve years',
      'The first match is on 6 January. All tickets for the opening game were sold within an hour, and the organisers added 4,000 seats.',
    ],
    ur: [
      'بارہ سال بعد ہاکی ٹیم پانچ میچوں کے لیے سندرا روانہ',
      'پہلا میچ 6 جنوری کو ہوگا۔ افتتاحی میچ کے تمام ٹکٹ ایک گھنٹے میں فروخت ہو گئے۔',
    ],
  },
  {
    ...other('sport'),
    importance: 4,
    hours: 19.9,
    pic: null,
    sources: 1,
    en: ['Marathon in Noor Bay moves to a cooler month', 'It will take place on 21 February.'],
    ur: ['نور بے میراتھن اب ٹھنڈے مہینے میں', 'دوڑ 21 فروری کو ہوگی۔'],
  },

  // Entertainment: 1
  {
    ...other('entertainment'),
    importance: 5,
    hours: 4.4,
    pic: 'cinema',
    sources: 1,
    en: [
      'Restored film from 1958 returns to the cinema where it was first shown',
      'Experts worked on the damaged reels for three years and found eleven lost minutes in a private collection. The first show is on Saturday, with live music by the Nahrabad Orchestra. Tickets cost the same as in 1958 on the first evening.',
    ],
    ur: [
      '1958 کی بحال شدہ فلم اسی سنیما میں واپس جہاں پہلی بار دکھائی گئی تھی',
      'ماہرین نے تین سال تک خراب ریلوں پر کام کیا اور ایک نجی ذخیرے سے گیارہ گمشدہ منٹ بھی مل گئے۔ پہلا شو ہفتے کو ہوگا۔',
    ],
  },
];
