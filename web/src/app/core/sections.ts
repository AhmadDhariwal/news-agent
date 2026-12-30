/** The sections of the news in the order of the page. The first two are the main ones. */
export const SECTIONS = [
  { id: 'pakistan', name: 'Pakistan', ur: 'پاکستان', main: true, link: '/pakistan' },
  { id: 'world', name: 'World', ur: 'دنیا', main: true, link: '/world' },
  { id: 'business', name: 'Business', ur: 'کاروبار', main: false, link: '/category/business' },
  {
    id: 'technology',
    name: 'Technology',
    ur: 'ٹیکنالوجی',
    main: false,
    link: '/category/technology',
  },
  { id: 'sport', name: 'Sport', ur: 'کھیل', main: false, link: '/category/sport' },
  {
    id: 'entertainment',
    name: 'Entertainment',
    ur: 'تفریح',
    main: false,
    link: '/category/entertainment',
  },
];

/** Parts of the world, with their names in both languages. */
const REGION_NAMES: Record<string, [string, string]> = {
  'south-asia': ['South Asia', 'جنوبی ایشیا'],
  'middle-east': ['Middle East', 'مشرق وسطیٰ'],
  'china-east-asia': ['China and East Asia', 'چین اور مشرقی ایشیا'],
  'russia-ukraine': ['Russia and Ukraine', 'روس اور یوکرین'],
  europe: ['Europe', 'یورپ'],
  americas: ['United States and the Americas', 'امریکا اور براعظم امریکا'],
  africa: ['Africa', 'افریقا'],
  other: ['Other', 'دیگر'],
};
export const REGIONS = Object.keys(REGION_NAMES);
export const regionName = (id: string, ur: boolean) => REGION_NAMES[id]?.[ur ? 1 : 0] ?? id;

/** The subjects of Pakistan news. */
export const TOPICS = ['national', 'provincial', 'economy', 'security', 'courts', 'other'];
