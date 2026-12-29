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
    'Residents can borrow three books at a time with a free neighbourhood card.',
    'مفت مقامی کارڈ کی مدد سے شہری ایک وقت میں تین کتابیں لے سکتے ہیں۔',
  ],
  [
    'Island ferry returns to {city} after a long winter',
    'طویل سردیوں کے بعد {city} کی فیری سروس بحال',
    'Two morning crossings will connect the island to the mainland each day.',
    'روزانہ صبح دو کشتیاں جزیرے سے ساحل تک جائیں گی۔',
  ],
  [
    'Farmers in {city} share a solar pump',
    '{city} کے کسانوں کا مشترکہ شمسی پمپ',
    'Twelve growers split the cost and take turns watering their fields.',
    'بارہ کسانوں نے مل کر اخراجات اٹھائے اور اب باری باری کھیت سیراب کرتے ہیں۔',
  ],
  [
    'A wetland outside {city} fills again',
    '{city} کے قریب جھیل پھر بھر گئی',
    'Herons have returned to nest along the eastern bank.',
    'مشرقی کنارے پر بگلے دوبارہ گھونسلے بنانے لگے ہیں۔',
  ],
  [
    'New cycle lanes link two halves of {city}',
    '{city} میں سائیکل کے نئے راستے',
    'A disused bridge now carries bikes and pedestrians.',
    'پرانا پل اب سائیکل سواروں اور پیدل چلنے والوں کے لیے کھول دیا گیا ہے۔',
  ],
  [
    '{city} market cuts stall fees in half',
    '{city} کی منڈی میں دکانوں کی فیس نصف',
    'The lower rate applies to small traders until spring.',
    'چھوٹے تاجروں کو بہار تک رعایت ملے گی۔',
  ],
  [
    'Students map heat across {city}',
    'طلبہ نے {city} میں گرمی کا نقشہ بنایا',
    'Sensors on buses record street temperatures every minute.',
    'بسوں پر لگے آلات ہر منٹ درجہ حرارت ریکارڈ کرتے ہیں۔',
  ],
  [
    '{city} wins the river cup by one run',
    '{city} نے ریور کپ ایک رن سے جیت لیا',
    'A run-out on the last ball decided the final.',
    'آخری گیند پر رن آؤٹ نے فائنل کا فیصلہ کر دیا۔',
  ],
  [
    'Silent cinema returns to {city}',
    '{city} میں خاموش فلموں کی واپسی',
    'Local musicians will accompany three films in the old courtyard.',
    'پرانے صحن میں تین فلموں کے ساتھ مقامی موسیقار دھنیں بجائیں گے۔',
  ],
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

export async function seed(db) {
  for (const c of categories)
    await db.query(
      'INSERT INTO categories VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      Object.values(c),
    );
  await db.exec(`INSERT INTO poems(poet,title,body,language,source_url)
    VALUES ('Mira Nahr','Dawn','A sparrow stitches morning to the sky.','en','https://example.org/poem')`);
  const date = new Date(Date.now() + 5 * 3600000);
  for (const [day, slot] of ['21:00', '10:00', '11:00', '15:00', '18:00', '21:00'].entries()) {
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
    for (const [i, category] of beats.entries()) {
      const en = report(i, day, 0),
        ur = report(i, day, 1);
      const id = day * 10 + i + 1;
      await db.query(
        `INSERT INTO stories(category,importance,headline,country,world_region,event_id)
        VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          category,
          10 - i,
          en.headline,
          category === 'world' ? 'Norland' : 'Pakistan',
          category === 'world' ? 'europe' : null,
          i === 0 || i === 2 ? day + 1 : null,
        ],
      );
      const sources = [
        'Harbour Post',
        'Rail Ledger',
        'Valley Wire',
        'Sun News',
        'Bay News',
        'The Echo',
        'Field Wire',
        'Hill Mail',
      ]
        .slice(0, i === 4 ? 8 : i ? 1 : 2)
        .map((source_name, k) => ({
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
            published_at: new Date(Date.parse(sent) - (10 + i * 9) * 60000),
            sources,
          },
        ]),
      ]);
      await db.query(
        'INSERT INTO edition_items(edition_id,story_version_id,position) VALUES ($1,$2,$3)',
        [day + 1, id, i + 1],
      );
    }
  }

  await db.exec(`
 UPDATE story_versions SET created_at = published_at;
 UPDATE stories SET topic=CASE WHEN id%2=0 THEN 'provincial' ELSE 'national' END;
 UPDATE stories SET country='Sundara',world_region='south-asia' WHERE category='world' AND id%10=5;
 INSERT INTO sources(id,name,feed_url,language,region,category_hint,ai_mode,enabled,show_summary)
 VALUES ('bay','Bay Dispatch','https://example.org/bay','en','europe','world','headline_only',true,true),
 ('hill','Hill Post','https://example.org/hill','ur','pakistan','pakistan','headline_only',true,false);
 INSERT INTO articles(source_id,original_url,canonical_url,title,title_norm,snippet,language,published_at)
 SELECT source,url,url,title,title,'The gates open at noon on Saturday.',lang,now() FROM (VALUES
 ('bay','https://example.org/garden','Garden gate reopens after repairs','en'),
 ('hill','https://example.org/river','دریا کے کنارے نیا راستہ کھل گیا','ur'),
 ('bay','https://example.org/library','Harbour library opens a new reading room','en'),
 ('hill','https://example.org/market','ہفتہ وار بازار کی نئی جگہ کا اعلان','ur')) t(source,url,title,lang);`);
}
