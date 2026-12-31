// All countries, with their people, capitals and governments in English and Urdu. This is the only
// list of countries in the
// project: it is used for stories with and without AI. A test compares it with the official list,
// so none is missing.
import { normalizeTitle } from '../text/normalize.js';

// id | region | English name | more English words | Urdu name and more Urdu words
// "~" marks a word with another meaning, such as "چین" (also: rest). It counts only when the rules
// below agree.
const COUNTRY_TABLE = `
pakistan|south-asia|Pakistan|Pakistani,Islamabad,Pakistani Taliban,Tehreek e Taliban,Tehreek i Taliban|پاکستان,پاکستانی,پاکستانیوں,اسلام آباد,تحریک طالبان,کالعدم ٹی ٹی پی
india|south-asia|India|Indian,New Delhi,Delhi,Modi,Srinagar,Jammu,Lok Sabha,Bharat|بھارت,بھارتی,انڈیا,انڈین,ہندوستان,ہندوستانی,نئی دہلی,دہلی,مودی,سری نگر,سرینگر,جموں
afghanistan|south-asia|Afghanistan|Afghan,Kabul,Taliban|افغانستان,افغان,افغانی,کابل,طالبان
bangladesh|south-asia|Bangladesh|Bangladeshi,Dhaka|بنگلہ دیش,بنگلادیش,بنگلہ دیشی,ڈھاکا,ڈھاکہ
nepal|south-asia|Nepal|Nepali,Nepalese,Kathmandu|نیپال,نیپالی,کھٹمنڈو
sri-lanka|south-asia|Sri Lanka|Sri Lankan,Colombo|سری لنکا,سری لنکن,کولمبو
bhutan|south-asia|Bhutan|Bhutanese,Thimphu|بھوٹان,تھمپو
maldives|south-asia|Maldives|Maldivian,Maldive|مالدیپ,مالے
iran|middle-east|Iran|Iranian,Tehran,Khamenei,IRGC|ایران,ایرانی,ایرانیوں,تہران,پاسداران انقلاب,خامنہ ای
turkey|middle-east|Turkey|Turkish,Turk,Turkiye,Ankara,Istanbul,Erdogan|ترکیہ,ترکی,~ترک,انقرہ,استنبول,اردوان,ایردوان
israel|middle-east|Israel|Israeli,Tel Aviv,Jerusalem,Netanyahu,Knesset,IDF|اسرائیل,اسرائیلی,تل ابیب,یروشلم,نیتن یاہو
gaza|middle-east|Palestine|Palestinian,Gaza,Gazan,Hamas,West Bank,Ramallah,Rafah|فلسطین,فلسطینی,فلسطینیوں,غزہ,حماس,مغربی کنارے,مغربی کنارہ,رام اللہ,رفح
egypt|middle-east|Egypt|Egyptian,Cairo|~مصر,مصری,قاہرہ
saudi|middle-east|Saudi Arabia|Saudi,Riyadh,Jeddah,Mecca,Makkah,Madinah|سعودی عرب,سعودی,سعودیہ,ریاض,جدہ,مکہ مکرمہ,مدینہ منورہ
uae|middle-east|United Arab Emirates|UAE,Emirati,Emirates,Abu Dhabi,Dubai,Sharjah|متحدہ عرب امارات,امارات,اماراتی,یو اے ای,ابوظبی,ابوظہبی,ابو ظہبی,دبئی,شارجہ
qatar|middle-east|Qatar|Qatari,Doha|قطر,قطری,دوحہ,دوحا
kuwait|middle-east|Kuwait|Kuwaiti,Kuwait City|کویت,کویتی
bahrain|middle-east|Bahrain|Bahraini,Manama|بحرین,بحرینی,منامہ
oman|middle-east|Oman|Omani,Muscat|~عمان,عمانی,سلطنت عمان,مسقط
yemen|middle-east|Yemen|Yemeni,Sanaa,Houthi,Aden|یمن,یمنی,صنعا,حوثی,حوثیوں,عدن
iraq|middle-east|Iraq|Iraqi,Baghdad,Kataib Hezbollah|عراق,عراقی,بغداد
syria|middle-east|Syria|Syrian,Damascus|~شام,شامی,ملک شام,دمشق
lebanon|middle-east|Lebanon|Lebanese,Beirut,Hezbollah,Hizbullah|لبنان,لبنانی,بیروت,حزب اللہ
jordan|middle-east|Jordan|~Jordan,Jordanian,Amman|اردن,اردنی
china|china-east-asia|China|~China,Chinese,Beijing,Shanghai,Xi Jinping|~چین,~چینی,چائنا,چائنیز,بیجنگ,شنگھائی,شی جن پنگ
taiwan|china-east-asia|Taiwan|Taiwanese,Taipei|تائیوان,تائیوانی,تائی پے
hong-kong|china-east-asia|Hong Kong|Hongkong|ہانگ کانگ
macau|china-east-asia|Macau|Macao|مکاؤ
japan|china-east-asia|Japan|Japanese,Tokyo|جاپان,جاپانی,ٹوکیو
south-korea|china-east-asia|South Korea|South Korean,Seoul,Korea,Korean|جنوبی کوریا,جنوبی کوریائی,سیول,سیئول,کوریا,کوریائی,کورین
north-korea|china-east-asia|North Korea|North Korean,Pyongyang,Kim Jong Un|شمالی کوریا,شمالی کوریائی,پیانگ یانگ,کم جونگ ان
mongolia|china-east-asia|Mongolia|Mongolian,Ulaanbaatar,Ulan Bator|منگولیا,اولان باتور
vietnam|china-east-asia|Vietnam|Vietnamese,Hanoi|ویتنام,ویت نام,ویتنامی,ہنوئی
thailand|china-east-asia|Thailand|Thai,Bangkok|تھائی لینڈ,تھائی,بنکاک
cambodia|china-east-asia|Cambodia|Cambodian,Phnom Penh|کمبوڈیا,کمبوڈین,نوم پن
laos|china-east-asia|Laos|Laotian,Vientiane|لاؤس,لاوس,وینتیان
myanmar|china-east-asia|Myanmar|Burmese,Burma,Naypyidaw,Yangon|میانمار,برما,برمی,نیپیداو,ینگون
malaysia|china-east-asia|Malaysia|Malaysian,Kuala Lumpur|ملائیشیا,ملائشیا,ملائیشین,کوالالمپور,کوالا لمپور
singapore|china-east-asia|Singapore|Singaporean|سنگاپور,سنگا پور
indonesia|china-east-asia|Indonesia|Indonesian,Jakarta|انڈونیشیا,انڈونیشین,انڈونیشی,جکارتہ
philippines|china-east-asia|Philippines|Philippine,Filipino,Manila|فلپائن,فلپائنی,منیلا
brunei|china-east-asia|Brunei|Bruneian,Brunei Darussalam,Bandar Seri Begawan|برونائی,برونائی دارالسلام
timor-leste|china-east-asia|Timor-Leste|East Timor,Timorese,Dili|مشرقی تیمور,تیمور لیسٹے,تیمور لیسٹ
russia|russia-ukraine|Russia|Russian,Moscow,Kremlin,Putin|روس,روسی,ماسکو,کریملن,پیوٹن,پوتن,پیوتن
ukraine|russia-ukraine|Ukraine|Ukrainian,Kyiv,Kiev,Zelensky,Zelenskyy|یوکرین,یوکرینی,یوکرائن,کیف,کیئف,زیلنسکی
britain|europe|United Kingdom|UK,Britain,British,Briton,England,English Channel,Scotland,Scottish,Wales,Welsh,Northern Ireland,Northern Irish,London,Downing Street,Great Britain|برطانیہ,برطانوی,یو کے,انگلینڈ,انگلستان,اسکاٹ لینڈ,ویلز,شمالی آئرلینڈ,لندن,سلطنت متحدہ
france|europe|France|French,Paris,Macron|فرانس,فرانسیسی,پیرس,میکرون
germany|europe|Germany|German,Berlin,Bundestag|جرمنی,جرمن,برلن
italy|europe|Italy|Italian,Rome|اٹلی,اطالوی,~روم
spain|europe|Spain|Spanish,Spaniard,Madrid|اسپین,سپین,ہسپانوی,میڈرڈ,ہسپانیہ
portugal|europe|Portugal|Portuguese,Lisbon|پرتگال,پرتگالی,لزبن
netherlands|europe|Netherlands|Dutch,Holland,Amsterdam,The Hague|نیدرلینڈز,نیدرلینڈ,نیدر لینڈز,ہالینڈ,ڈچ,ولندیزی,ایمسٹرڈیم,دی ہیگ
belgium|europe|Belgium|Belgian,Brussels|بیلجیم,بیلجیئم,بیلجین,برسلز
luxembourg|europe|Luxembourg|Luxembourgish|لکسمبرگ,لگزمبرگ
switzerland|europe|Switzerland|Swiss,Bern,Geneva,Zurich|سوئٹزرلینڈ,سوئٹزر لینڈ,سوئس,برن,جنیوا
austria|europe|Austria|Austrian,Vienna|آسٹریا,آسٹرین,ویانا
ireland|europe|Ireland|Irish,Dublin|آئرلینڈ,آئرش,ڈبلن
denmark|europe|Denmark|Danish,Dane,Copenhagen,Greenland,Greenlandic|ڈنمارک,ڈینش,کوپن ہیگن,گرین لینڈ
sweden|europe|Sweden|Swedish,Swede,Stockholm|سویڈن,سویڈش,اسٹاک ہوم
norway|europe|Norway|Norwegian,Oslo|ناروے,نارویجن,اوسلو
finland|europe|Finland|Finnish,Finn,Helsinki|فن لینڈ,فنش,فنلینڈ,ہیلسنکی
iceland|europe|Iceland|Icelandic,Reykjavik|آئس لینڈ,ریکیاوک
poland|europe|Poland|~Polish,Warsaw|پولینڈ,پولش,وارسا
czechia|europe|Czechia|Czech,Czech Republic,Prague|چیکیا,چیک جمہوریہ,جمہوریہ چیک,پراگ
slovakia|europe|Slovakia|Slovak,Bratislava|سلوواکیہ,سلوواکیا,براٹیسلاوا
slovenia|europe|Slovenia|Slovenian,Slovene,Ljubljana|سلووینیا,لیوبلیانا
hungary|europe|Hungary|Hungarian,Budapest|ہنگری,ہنگیرین,بوڈاپیسٹ
romania|europe|Romania|Romanian,Bucharest|رومانیہ,بخارسٹ
bulgaria|europe|Bulgaria|Bulgarian|بلغاریہ,بلغارین
greece|europe|Greece|Greek,Athens|یونان,یونانی,ایتھنز
cyprus|europe|Cyprus|Cypriot,Nicosia|قبرص,قبرصی,نکوسیا
malta|europe|Malta|Maltese,Valletta|~مالٹا,والیٹا
croatia|europe|Croatia|Croatian,Croat,Zagreb|کروشیا,کروئیشیا,زغرب
serbia|europe|Serbia|Serbian,Serb,Belgrade|سربیا,سربیائی,بلغراد
bosnia|europe|Bosnia and Herzegovina|Bosnia,Bosnian,Herzegovina,Sarajevo|بوسنیا و ہرزیگووینا,بوسنیا,بوسنیائی,سرائیوو,سراجیوو
montenegro|europe|Montenegro|Montenegrin,Podgorica|مونٹینیگرو,مونٹی نیگرو,پوڈگوریکا,مونٹے نیگرو
north-macedonia|europe|North Macedonia|Macedonia,Macedonian,Skopje|شمالی مقدونیہ,مقدونیہ,اسکوپجے
albania|europe|Albania|Albanian,Tirana|البانیہ,البانوی,تیرانا
kosovo|europe|Kosovo|Kosovar,Pristina|کوسووو,کوسوو,پرسٹینا
estonia|europe|Estonia|Estonian,Tallinn|ایسٹونیا,اسٹونیا,ٹالن
latvia|europe|Latvia|Latvian,Riga|لٹویا,ریگا
lithuania|europe|Lithuania|Lithuanian,Vilnius|لتھوانیا,لیتھوانیا,ولنیئس,لیتھونیا
belarus|europe|Belarus|Belarusian,Minsk|بیلاروس,بیلاروسی,منسک
moldova|europe|Moldova|Moldovan,Chisinau|مالدووا,مالڈووا,چیسیناؤ
georgia|europe|Georgia|~Georgia,Georgian,Tbilisi|~جارجیا,جارجیائی,تبلیسی
armenia|europe|Armenia|Armenian,Yerevan|آرمینیا,آرمینیائی,یریوان
azerbaijan|europe|Azerbaijan|Azerbaijani,Azeri,Baku|آذربائیجان,آذربائیجانی,باکو
andorra|europe|Andorra|Andorran|انڈورا,اینڈورا
liechtenstein|europe|Liechtenstein|Vaduz|لیختنسٹائن,لیکٹنسٹائن,لیشٹنسٹائن
monaco|europe|Monaco|Monegasque|موناکو
san-marino|europe|San Marino|Sammarinese|سان مارینو
vatican|europe|Vatican City|Vatican,Holy See|ویٹیکن سٹی,ویٹیکن
kazakhstan|other|Kazakhstan|Kazakh,Astana,Almaty|قازقستان,قازق,آستانہ قازقستان,قزاخستان
uzbekistan|other|Uzbekistan|Uzbek,Tashkent|ازبکستان,ازبک,تاشقند
tajikistan|other|Tajikistan|Tajik,Dushanbe|تاجکستان,تاجک,دوشنبے
kyrgyzstan|other|Kyrgyzstan|Kyrgyz,Bishkek|کرغزستان,کرغیزستان,کرغز,بشکیک
turkmenistan|other|Turkmenistan|Turkmen,Ashgabat|ترکمانستان,ترکمان,اشک آباد
us|americas|United States|US,USA,American,America,Washington,Trump,White House,Pentagon,Capitol Hill,New York,California,Texas,Florida,Miami,Los Angeles,Chicago|امریکا,امریکہ,امریکی,امریکیوں,ریاستہائے متحدہ,یو ایس,واشنگٹن,ٹرمپ,وائٹ ہاؤس,پینٹاگون,نیویارک,نیو یارک,کیلیفورنیا,ٹیکساس,فلوریڈا
canada|americas|Canada|Canadian,Ottawa,Toronto|کینیڈا,کینیڈین,اوٹاوا,ٹورنٹو
mexico|americas|Mexico|Mexican,Mexico City|میکسیکو,میکسیکن
cuba|americas|Cuba|Cuban,Havana|کیوبا,کیوبن,کیوبائی,ہوانا
haiti|americas|Haiti|Haitian,Port au Prince|ہیٹی,ہیٹین,پورٹ او پرنس
dominican-republic|americas|Dominican Republic|Dominican,Santo Domingo|جمہوریہ ڈومینیکن,ڈومینیکن ریپبلک,ڈومینیکن,سانتو ڈومنگو
dominica|americas|Dominica|Roseau|ڈومینیکا,ڈومنیکا
jamaica|americas|Jamaica|Jamaican|جمیکا,کنگسٹن جمیکا,جمائیکا
bahamas|americas|Bahamas|Bahamian,Nassau|بہاماس,بہامس,ناساؤ
barbados|americas|Barbados|Barbadian,Bridgetown|بارباڈوس,برج ٹاؤن
trinidad|americas|Trinidad and Tobago|Trinidad,Trinidadian,Tobago,Port of Spain|ٹرینیڈاڈ اور ٹوباگو,ٹرینیڈاڈ,پورٹ آف اسپین,ترینیداد اور ٹوباگو
antigua|americas|Antigua and Barbuda|Antigua,Antiguan,Barbuda|اینٹیگوا اور باربوڈا,اینٹیگا,اینٹیگوا,انٹیگوا اور باربودا
saint-lucia|americas|Saint Lucia|St Lucia,Saint Lucian,Castries|سینٹ لوشیا,سینٹ لوسیا
saint-vincent|americas|Saint Vincent and the Grenadines|Saint Vincent,St Vincent,Grenadines|سینٹ ونسنٹ اور گریناڈائنز,سینٹ ونسنٹ
saint-kitts|americas|Saint Kitts and Nevis|Saint Kitts,St Kitts,Basseterre|سینٹ کٹس اور نیوس,سینٹ کٹس
grenada|americas|Grenada|Grenadian|گریناڈا,گریناڈا
guatemala|americas|Guatemala|Guatemalan|گوئٹے مالا,گواٹے مالا
belize|americas|Belize|Belizean,Belmopan|بیلیز,بیلائز
honduras|americas|Honduras|Honduran,Tegucigalpa|ہونڈوراس,ہنڈوراس,ہونڈاروس
el-salvador|americas|El Salvador|Salvadoran,San Salvador|ایل سلواڈور,السلواڈور,ال سلواڈور
nicaragua|americas|Nicaragua|Nicaraguan,Managua|نکاراگوا,ماناگوا,نکاراگووا
costa-rica|americas|Costa Rica|Costa Rican|کوسٹا ریکا,کوسٹاریکا
panama|americas|Panama|~Panama,Panamanian|~پاناما,~پانامہ
colombia|americas|Colombia|Colombian,Bogota|کولمبیا,کولمبین,بوگوٹا
venezuela|americas|Venezuela|Venezuelan,Caracas,Maduro|وینزویلا,وینیزویلا,کراکس,مادورو,وینزوئیلا
guyana|americas|Guyana|Guyanese|گیانا,گیانی
suriname|americas|Suriname|Surinamese,Paramaribo|سرینام,سورینام
ecuador|americas|Ecuador|Ecuadorian,Ecuadorean,Quito|ایکواڈور,کیٹو
peru|americas|Peru|Peruvian,Lima|~پیرو,لیما
bolivia|americas|Bolivia|Bolivian,La Paz|بولیویا,لا پاز
brazil|americas|Brazil|Brazilian,Brasilia,Sao Paulo,Rio de Janeiro|برازیل,برازیلی,برازیلین,برازیلیا,ریو ڈی جنیرو
paraguay|americas|Paraguay|Paraguayan,Asuncion|پیراگوئے,پیراگوائے
uruguay|americas|Uruguay|Uruguayan,Montevideo|یوراگوئے,یوروگوئے,مونٹی ویڈیو
argentina|americas|Argentina|Argentine,Argentinian,Buenos Aires,Milei|ارجنٹینا,ارجنٹائن,ارجنٹائنی,بیونس آئرس
chile|americas|Chile|Chilean|~چلی,چلی کے دارالحکومت
puerto-rico|americas|Puerto Rico|Puerto Rican|پورٹو ریکو,پیورٹو ریکو
morocco|africa|Morocco|Moroccan,Rabat,Casablanca|مراکش,مراکشی,رباط
algeria|africa|Algeria|Algerian,Algiers|الجزائر,الجیریا,الجزائری
tunisia|africa|Tunisia|Tunisian,Tunis|تیونس,تیونسی,تونس
libya|africa|Libya|Libyan,Tripoli,Benghazi|لیبیا,لیبیائی,طرابلس,بن غازی
sudan|africa|Sudan|Sudanese,Khartoum,Darfur|سوڈان,سوڈانی,خرطوم,دارفور
south-sudan|africa|South Sudan|South Sudanese,Juba|جنوبی سوڈان,جوبا
ethiopia|africa|Ethiopia|Ethiopian,Addis Ababa,Tigray|ایتھوپیا,ایتھوپین,عدیس ابابا,ادیس ابابا
eritrea|africa|Eritrea|Eritrean,Asmara|اریٹیریا,اریٹریا,اسمارا
djibouti|africa|Djibouti|Djiboutian|جبوتی
somalia|africa|Somalia|Somali,Mogadishu,Somaliland|صومالیہ,صومالی,موغادیشو,صومالی لینڈ
kenya|africa|Kenya|Kenyan,Nairobi|کینیا,کینین,نیروبی
uganda|africa|Uganda|Ugandan,Kampala|یوگنڈا,یوگینڈا,کمپالا
tanzania|africa|Tanzania|Tanzanian,Dodoma,Dar es Salaam,Zanzibar|تنزانیہ,تنزانین,ڈوڈوما,دارالسلام,زنجبار
rwanda|africa|Rwanda|Rwandan,Kigali|روانڈا,کیگالی
burundi|africa|Burundi|Burundian,Gitega,Bujumbura|برونڈی,بوجمبورا
dr-congo|africa|Democratic Republic of the Congo|Democratic Republic of Congo,DR Congo,DRC,~Congo,Congolese,Kinshasa,Goma|جمہوریہ کانگو,ڈی آر کانگو,ڈیموکریٹک ریپبلک آف کانگو,~کانگو,کنشاسا
congo|africa|Republic of the Congo|Republic of Congo,Congo Brazzaville,Brazzaville|کانگو برازاویل,برازاویل,کانگو برازاویلے
cameroon|africa|Cameroon|Cameroonian,Yaounde|کیمرون,یاؤنڈے
car|africa|Central African Republic|Bangui|وسطی افریقی جمہوریہ,بنگوئی,وسط افریقی جمہوریہ
gabon|africa|Gabon|Gabonese,Libreville|گیبون,گبون,لیبرے ویل
equatorial-guinea|africa|Equatorial Guinea|Malabo|استوائی گنی,ملابو,استوائی گیانا
sao-tome|africa|Sao Tome and Principe|Sao Tome|ساؤ ٹومے اور پرنسپے,ساؤ ٹومے
chad|africa|Chad|~Chad,Chadian,NDjamena|چاڈ,انجمینا
nigeria|africa|Nigeria|Nigerian,Abuja,Lagos,Boko Haram|نائجیریا,نائیجیریا,نائجیرین,ابوجا,لاگوس,بوکو حرام
niger|africa|Niger|Nigerien,Niamey|نائجر,نائیجر,نیامی
mali|africa|Mali|Malian,Bamako|~مالی,باماکو,بماکو
burkina-faso|africa|Burkina Faso|Burkinabe,Ouagadougou|برکینا فاسو,اواگادوگو
mauritania|africa|Mauritania|Mauritanian,Nouakchott|موریطانیہ,ماریطانیہ,نواکشوط
senegal|africa|Senegal|Senegalese,Dakar|سینیگال,ڈاکار,سینیگل
gambia|africa|Gambia|Gambian,Banjul|گیمبیا,بنجول
guinea|africa|Guinea|~Guinea,Guinean,Conakry|~گنی,کوناکری
guinea-bissau|africa|Guinea-Bissau|Bissau|گنی بساؤ,بساؤ
sierra-leone|africa|Sierra Leone|Sierra Leonean,Freetown|سیرالیون,سیرا لیون,فری ٹاؤن
liberia|africa|Liberia|Liberian,Monrovia|لائبیریا,منروویا
ivory-coast|africa|Ivory Coast|Cote dIvoire,Ivorian,Abidjan,Yamoussoukro|آئیوری کوسٹ,کوٹ ڈی آئیور,عابد جان,کوٹ ڈی آئیوری
ghana|africa|Ghana|Ghanaian,Accra|گھانا,اکرا
togo|africa|Togo|Togolese,Lome|ٹوگو,لومے
benin|africa|Benin|Beninese,Porto Novo,Cotonou|بینن,بینین,پورٹو نووو
cape-verde|africa|Cape Verde|Cabo Verde,Cape Verdean,Praia|کیپ ورڈی,کیپ وردے
angola|africa|Angola|Angolan,Luanda|انگولا,لوانڈا
zambia|africa|Zambia|Zambian,Lusaka|زیمبیا,لوساکا,زامبیا
zimbabwe|africa|Zimbabwe|Zimbabwean,Harare|زمبابوے,زمبابوین,ہرارے
malawi|africa|Malawi|Malawian,Lilongwe|ملاوی,لیلونگوے
mozambique|africa|Mozambique|Mozambican,Maputo|موزمبیق,ماپوتو
madagascar|africa|Madagascar|Malagasy,Antananarivo|مڈغاسکر,انتاناناریوو
mauritius|africa|Mauritius|Mauritian,Port Louis|ماریشس,پورٹ لوئس
seychelles|africa|Seychelles|Seychellois|سیشلز,سیچیلز,سشلیز
comoros|africa|Comoros|Comorian,Moroni|کوموروس,جزائر قمر
namibia|africa|Namibia|Namibian,Windhoek|نمیبیا,ونڈہوک,نامیبیا
botswana|africa|Botswana|Batswana,Gaborone|بوٹسوانا,گیبرون,بوتسوانا
south-africa|africa|South Africa|South African,Pretoria,Johannesburg,Cape Town|جنوبی افریقہ,جنوبی افریقا,جنوبی افریقی,پریٹوریا,جوہانسبرگ,کیپ ٹاؤن
lesotho|africa|Lesotho|Basotho,Maseru|لیسوتھو,ماسیرو
eswatini|africa|Eswatini|Swaziland,Swazi,Mbabane|ایسواتینی,سوازی لینڈ,سواتنی
western-sahara|africa|Western Sahara|Sahrawi|مغربی صحارا
australia|other|Australia|Australian,Canberra,Sydney,Melbourne|آسٹریلیا,آسٹریلوی,کینبرا,سڈنی,میلبرن
new-zealand|other|New Zealand|New Zealander,Wellington,Auckland,Kiwis|نیوزی لینڈ,ویلنگٹن,آکلینڈ
papua-new-guinea|other|Papua New Guinea|Papua New Guinean,Port Moresby|پاپوا نیو گنی,پورٹ مورسبی,پاپوآ نیو گنی
fiji|other|Fiji|Fijian,Suva|فجی,سووا
solomon-islands|other|Solomon Islands|Honiara|جزائر سلیمان,سولومن جزائر,ہونیارا,سولومن آئلینڈز
vanuatu|other|Vanuatu|Port Vila|وانواتو,وینواٹو,وینوآٹو
samoa|other|Samoa|Samoan,Apia|سامووا,ساموا,ساموآ
tonga|other|Tonga|Tongan,Nukualofa|ٹونگا
kiribati|other|Kiribati|Tarawa|کریباتی,کریباٹی
tuvalu|other|Tuvalu|Tuvaluan,Funafuti|ٹوالو,ٹووالو
nauru|other|Nauru|Nauruan|ناؤرو,نورو,نؤرو
palau|other|Palau|Palauan,Ngerulmud|پلاؤ جزائر,پالاؤ
micronesia|other|Micronesia|Micronesian,Palikir|مائکرونیشیا,مائیکرونیشیا
marshall-islands|other|Marshall Islands|Marshallese,Majuro|جزائر مارشل,مارشل آئی لینڈز,مارشل آئلینڈز`;

// These contain the name of a country and mean something else.
const OTHER_MEANINGS = (
  'Indian Ocean,Gulf of Aden,Gulf of Oman,Latin America,South America,Central America,North America,Latin American,South American,Gulf of Mexico,New Mexico,Persian Gulf,Panama Papers,Panama Leaks,China Cutting,Guinea Pig,Guinea Pigs,Congo Virus,Congo Fever,American Samoa,Air India,' +
  'Washington Sundar,Denzel Washington,Paris Hilton,German Shepherd,Brussels Sprouts,Turkish Delight,New York Times,Washington Post,' +
  'بحر ہند,خلیج عدن,خلیج عمان,لاطینی امریکا,لاطینی امریکہ,جنوبی امریکا,جنوبی امریکہ,وسطی امریکا,براعظم امریکا,پاناما لیکس,پاناما پیپرز,چائنا کٹنگ,کانگو وائرس,کانگو بخار,خلیج میکسیکو'
).split(',');

/** @typedef {{ id: string, region: string, name: string, name_ur: string }} Country */

/** @type {Map<string, Country>} */
const COUNTRY_BY_ID = new Map();
/**
 * The phrases that start with a word, the longest first.
 * @type {Map<string, Array<{ words: string[], id: string | null, isDoubtful: boolean }>>}
 */
const PHRASES = new Map();

/** @param {string} phrase @param {string | null} id @param {boolean} [isDoubtful] */
function addPhrase(phrase, id, isDoubtful = false) {
  const words = normalizeTitle(phrase).split(' ');
  const list = PHRASES.get(words[0]) ?? [];
  if (!list.some((item) => item.words.join(' ') === words.join(' ')))
    list.push({ words, id, isDoubtful });
  PHRASES.set(words[0], list);
}

for (const line of COUNTRY_TABLE.trim().split('\n')) {
  const [id, region, name, english, urdu] = line.split('|');
  COUNTRY_BY_ID.set(id, { id, region, name, name_ur: urdu.split(',')[0].replace('~', '') });
  const words = [...english.split(','), ...urdu.split(',')];
  if (!english.includes(`~${name}`)) words.unshift(name);
  for (const word of words) addPhrase(word.replace('~', ''), id, word.startsWith('~'));
}
for (const phrase of OTHER_MEANINGS) addPhrase(phrase, null);
for (const list of PHRASES.values()) list.sort((a, b) => b.words.length - a.words.length);

/** Every country in the list. @returns {Country[]} */
export const allCountries = () => [...COUNTRY_BY_ID.values()];

/** @param {string | null | undefined} id @returns {Country | null} */
export const countryById = (id) => COUNTRY_BY_ID.get(id ?? '') ?? null;

const AMERICAN_STATE =
  /\b(?:US|USA|America|Atlanta|Savannah|Augusta|[Gg]overnor|[Ss]enat(?:e|or)|[Cc]ounty|[Ss]heriff|[Ss]tate of|Republicans?|Democrats?|Trump|Biden|Bulldogs)\b|امریک|اٹلانٹا|گورنر|سینیٹ|ریپبلکن|ریاست جارجیا/;
const PLACE_BEFORE =
  /(?:^|\s)(?:in|from|to|into|near|across|via|through|between|neighbou?ring|visits?|visited|leaves?|(?:talks|border|ties|trade|deal|agreement|relations|war|peace|treaty) with|king of|president of|people of|capital of|east of|west of|north of|south of|lake|egypt and|iraq and|syria and|israel and|lebanon and|qatar and|sudan and|niger and|libya and|cameroon and)$/i;
const PLACE_AFTER =
  /^(?:s )?(?:king|queen|crown prince|president|prime minister|pm|foreign|government|army|military|air force|parliament|court|border|capital|refugees?|officials?|rebels?|junta|says|urges|condemns|recalls|expels|closes|opens|signs|agrees|and (?:egypt|iraq|syria|israel|lebanon|qatar|saudi|sudan|niger|libya|cameroon|the|other))\b/i;

/**
 * Words with two meanings. Each rule gets the words before and after, and the whole text.
 * @type {Record<string, (before: string, after: string, text: string) => boolean | string>} A
 *   string is another country.
 */
// "Michael Jordan opens a restaurant": a word with a capital letter before it, but not "Why", "And"
// or another country.
const FIRST_NAME_BEFORE =
  /(?:^|\s)(?!(?:And|As|But|How|If|In|King|The|To|When|While|Why|With|After|Before|Will|Says?|Israel|Egypt|Syria|Iraq|Iran|Lebanon|Palestine|Turkey|Qatar|Kuwait|UAE|US|UK|Arabia|Emirates|Niger|Nigeria|Sudan|Libya|Cameroon|Mali)$)[A-Z][a-z]{2,}$/;
const MEANINGS = {
  // Also a first name and a family name: "Michael Jordan", "Jordan Spieth".
  jordan: (before, after, text) =>
    PLACE_BEFORE.test(before) ||
    (PLACE_AFTER.test(after) && !FIRST_NAME_BEFORE.test(before)) ||
    /\bAmman\b|Jordanian/.test(text) ||
    (after === '' && before === ''),
  chad: (before, after, text) =>
    PLACE_BEFORE.test(before) ||
    (PLACE_AFTER.test(after) && !FIRST_NAME_BEFORE.test(before)) ||
    /Djamena|Chadian|\bSahel\b/.test(text) ||
    (after === '' && before === ''),
  // Also a state of the USA.
  georgia: (_, __, text) =>
    AMERICAN_STATE.test(text) && !/Tbilisi|Georgian/.test(text) ? 'us' : true,
  جارجیا: (_, __, text) => (AMERICAN_STATE.test(text) && !/تبلیسی/.test(text) ? 'us' : true),
  polish: (_, after) => !/^(?:your|their|his|her|up|off|the)\b/.test(after),
  china: (before) => !/\b(?:bone|fine)$/.test(before),
  guinea: () => true,
  congo: () => true,
  panama: (_, after) => !/^(?:case|verdict|hat|papers|leaks)\b/.test(after),
  پانامہ: (_, after) => !/^(?:کیس|لیکس|پیپرز|اسکینڈل)/.test(after),
  پاناما: (_, after) => !/^(?:کیس|لیکس|پیپرز|اسکینڈل)/.test(after),
  کانگو: (_, after) => !/^(?:وائرس|بخار|کے مریض|سے متاثر)/.test(after),
  // "چین" also means rest: "چین کی نیند", "بے چین", "سکون اور چین".
  چین: (before, after) =>
    !/(?:^|\s)(?:بے|سکھ|امن و|سکون و|سکون اور|آرام و|آرام اور|دل کا|دل کو|کو|ایک پل)$/.test(
      before,
    ) &&
    !/^(?:و |کی نیند|کی سانس|کی زندگی|کی بانسری|سے (?:بیٹھ|سو|رہ|جی|نہ|نہیں)|نہ |نہیں|آ|مل|چھین|اور سکون|اور آرام|لینے)/.test(
      after,
    ),
  // "چینی" also means sugar.
  چینی: (before, after, text) =>
    !/(?:کلو|ٹن|آٹا|آٹے|گھی|دال|بوری|فی کلو)(?: اور)?$/.test(before) &&
    !/^(?:کی (?:فی|قیمت|قیمتوں|برآمد|درآمد|پیداوار|بوری|قلت|ذخیرہ|اسمگلنگ|خرید|فروخت|سپلائی)|کے (?:نرخ|دام|ذخائر|بحران|کارخان)|کا (?:بحران|کوٹہ|استعمال|ذخیرہ)|مہنگ|سست|ملز|مل |بحران|فی |درآمد|برآمد|اسکینڈل|مافیا|اور (?:آٹا|آٹے|گھی|گڑ))/.test(
      after,
    ) &&
    !/شوگر|گنے|کرشنگ|فی کلو|چینی کی قیمت/.test(text),
  // "شام" also means evening.
  شام: (before, after, text) =>
    /دمشق|شامی|بشار/.test(text) ||
    (/^(?:میں|کے (?!وقت|اوقات|بعد)|کی |کا |نے|پر|سے (?!پہلے|رات|صبح|لے)|اور (?:لبنان|عراق|ترک|ایران|اسرائیل|اردن|یمن|فلسطین|روس))/.test(
      after,
    ) &&
      !/(?:^|\s)(?:آج|کل|گزشتہ|گذشتہ|ہر|اس|اسی|دیر|سرد|و|صبح|رات|(?:پیر|منگل|بدھ|جمعرات|جمعہ|جمعے|ہفتے|ہفتہ|اتوار|روز|دن) کی)$/.test(
        before,
      )),
  // "مالی" also means financial.
  مالی: (_, after, text) =>
    /باماکو|بماکو/.test(text) ||
    /^(?:میں|کے (?:صدر|فوج|دارالحکومت|شمال|جنوب|وزیر)|کی (?:فوج|حکومت|جنتا))/.test(after),
  // "چلی" also means "went" or "ran".
  چلی: (before, after) =>
    (after === '' && before === '') ||
    (/^(?:میں|کے |کا |پر|نے|سے |کی (?:حکومت|فوج|عدالت|پارلیمنٹ|پولیس|بندرگاہ))/.test(after) &&
      !/(?:^|\s)(?:گولی|گولیاں|ہوا|ہوائیں|بات|ٹرین|گاڑی|لے|لہر|فلم)$/.test(before)),
  // "پر مصر" also means insisting on something.
  مصر: (before, after) =>
    !(
      /(?:^|\s)(?:پر|بضد اور)$/.test(before) ||
      /^(?:ہے|ہیں|تھا|تھے|رہے|رہا|رہی)(?:\s|$)/.test(after)
    ),
  پیرو: (_, after) => /^(?:میں|کے (?:صدر|دارالحکومت|وزیر|سابق)|کی (?:حکومت|پارلیمنٹ))/.test(after),
  مالٹا: (_, after, text) =>
    /والیٹا/.test(text) ||
    (/^(?:میں|کے |کی |کا |سے )/.test(after) && !/کینو|پھل|کلو|جوس|باغ/.test(text)),
  روم: (before, after) =>
    /^(?:میں|کے |کی |کا |سے )/.test(after) &&
    !/(?:واش|باتھ|کنٹرول|ڈرائنگ|بیڈ|کلاس|اسٹاف|نیوز|سرور|چیٹ|میٹنگ|بحیرہ)$/.test(before),
  گنی: (_, after) => /^(?:میں|کے (?:صدر|دارالحکومت|وزیر|فوج)|کی (?:حکومت|فوج|جنتا))/.test(after),
  // The capital of Jordan is written in the same way as Oman.
  عمان: (_, __, text) => (/اردن/.test(text) ? 'jordan' : true),
  // "ترک" also means giving something up.
  ترک: (_, after) => !/^(?:کر|کیا|کی |کرن|کرد|نہ|وطن|تعلق|ہو)/.test(after),
};

/** @typedef {{ id: string, start: number, end: number }} CountryMention Numbers of words. */

/**
 * Finds the countries in a text, by their names, people, capitals and governments. English names
 * need a capital letter.
 * @param {string} text
 * @returns {{ words: string[], mentions: CountryMention[], used: Set<number> }} used: the numbers
 *   of all words that belong to a name.
 */
export function readCountries(text) {
  const plain = text
    .replace(/\b([A-Z])\.\s?([A-Z])\.?(?:\s?([A-Z])\.)?(?![a-z])/g, '$1$2$3')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');
  const words = plain.match(/[\p{L}\p{M}\p{N}'’`]+/gu) ?? [];
  const keys = words.map((word) => normalizeTitle(word.replace(/['’`]s$/i, '')));
  /** @type {CountryMention[]} */
  const mentions = [];
  /** @type {Set<number>} */
  const used = new Set();
  const isName = (/** @type {string} */ word) => !/^[a-z]/.test(word);
  for (let i = 0; i < words.length; i += 1) {
    if (!isName(words[i])) continue;
    const single = keys[i].length > 3 && keys[i].endsWith('s') ? keys[i].slice(0, -1) : null;
    const options = [
      ...(PHRASES.get(keys[i]) ?? []),
      ...(single ? (PHRASES.get(single) ?? []).filter((item) => item.words.length === 1) : []),
    ];
    const found = options.find((item) =>
      item.words.every(
        (word, n) =>
          n === 0 ||
          keys[i + n] === word ||
          (n === item.words.length - 1 && keys[i + n] === `${word}s`),
      ),
    );
    // "us" is a word, "US" is a country.
    if (
      !found ||
      (/^(?:us|uk|uae|usa|drc|idf|irgc)$/.test(keys[i]) &&
        words[i] !== words[i].toUpperCase() &&
        !/^UKs?$/.test(words[i]))
    )
      continue;
    const end = i + found.words.length;
    let { id } = found;
    if (id && found.isDoubtful) {
      const meaning =
        MEANINGS[found.words[0]]?.(
          words.slice(Math.max(0, i - 3), i).join(' '),
          words
            .slice(end, end + 4)
            .join(' ')
            .replace(/^['’]?s /, ''),
          plain,
        ) ?? true;
      if (typeof meaning === 'string') id = meaning;
      else if (!meaning) id = null;
      if (!id) continue;
    }
    for (let n = i; n < end; n += 1) used.add(n);
    if (id) mentions.push({ id, start: i, end });
    i = end - 1;
  }
  return { words, mentions, used };
}

/**
 * The ids of the countries in a text, in their order.
 * @param {string | null | undefined} text
 * @returns {string[]}
 */
export const countriesIn = (text) => [
  ...new Set(readCountries(String(text ?? '')).mentions.map(({ id }) => id)),
];
