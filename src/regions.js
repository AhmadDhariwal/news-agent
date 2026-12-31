// The fixed lists for places and subjects. Gemini may only answer with these ids.

export const WORLD_REGIONS = [
  { id: 'south-asia', name_en: 'South Asia', name_ur: 'جنوبی ایشیا' },
  { id: 'middle-east', name_en: 'Middle East', name_ur: 'مشرق وسطیٰ' },
  { id: 'china-east-asia', name_en: 'China and East Asia', name_ur: 'چین اور مشرقی ایشیا' },
  { id: 'russia-ukraine', name_en: 'Russia and Ukraine', name_ur: 'روس اور یوکرین' },
  { id: 'europe', name_en: 'Europe', name_ur: 'یورپ' },
  {
    id: 'americas',
    name_en: 'United States and the Americas',
    name_ur: 'امریکا اور براعظم امریکا',
  },
  { id: 'africa', name_en: 'Africa', name_ur: 'افریقا' },
  { id: 'other', name_en: 'Other', name_ur: 'دیگر' },
];

/** The subject of a story. It is used to balance the Pakistan section. */
export const TOPICS = ['national', 'provincial', 'economy', 'security', 'courts', 'other'];

const SOURCE_REGIONS = /** @type {Record<string, string>} */ ({
  pakistan: 'south-asia',
  india: 'south-asia',
  'middle-east': 'middle-east',
  china: 'china-east-asia',
  russia: 'russia-ukraine',
  ukraine: 'russia-ukraine',
  europe: 'europe',
  america: 'americas',
  africa: 'africa',
});

/** True for "Pakistan", "Pakistan and China" or "Azad Kashmir". @param {string} country */
export const isPakistan = (country) =>
  /\bPakistan\b|\bAzad\b.*\bKashmir\b|\bGilgit\b/i.test(country);

/**
 * The best guess when Gemini did not answer: where the source reports from.
 * @param {string} region
 */
export const regionOfSource = (region) => SOURCE_REGIONS[region] ?? 'other';
