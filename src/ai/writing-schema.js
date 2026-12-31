// Schema and constants for written story answers.

export const TEXT_FIELDS = [
  'headline',
  'what_happened',
  'why_it_matters',
  'background',
  'conflicting_reports',
];
export const REQUIRED_TEXT = ['headline', 'what_happened'];
export const MAX_LENGTH = {
  headline: 160,
  what_happened: 1200,
  why_it_matters: 300,
  background: 400,
  conflicting_reports: 400,
};
export const NOTHING =
  /^(?:null|none|nil|n\/a|no (?:new |major |significant )?(?:change|changes|update|updates)\b.*|کوئی نہیں|نہیں)\.?$/i;
export const ATTRIBUTION =
  /\b(?:sa(?:id|ys?|ying)|according to|claim(?:s|ed)?|announce[sd]?|state[sd]|statement|report(?:s|ed)|accuse[sd]?|call(?:s|ed)|describe[sd]?|argue[sd]?|den(?:y|ies|ied)|blame[sd]?|told|warn(?:s|ed)|insist(?:s|ed)?)\b/i;
export const URDU_ATTRIBUTION = /کے مطابق|کہنا|کہا|کہتے|دعو|الزام|بتایا|بیان|ٹھہرا/;

const languageSchema = {
  type: 'object',
  properties: Object.fromEntries(
    TEXT_FIELDS.map((field) => {
      let type = ['string', 'null'];
      if (REQUIRED_TEXT.includes(field)) type = 'string';
      return [field, { type }];
    }),
  ),
  required: [...REQUIRED_TEXT, 'reading'],
};
languageSchema.properties.reading = {
  type: 'array',
  items: { type: 'string' },
};

export const SECTIONS = ['pakistan', 'world', 'business', 'technology', 'sport', 'entertainment'];

// One name in both languages.
const pairSchema = {
  type: 'object',
  properties: { english: { type: 'string' }, urdu: { type: 'string' } },
  required: ['english', 'urdu'],
};

export const WRITING_SCHEMA = {
  type: 'object',
  properties: {
    stories: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          story_ref: { type: 'integer' },
          what_changed: { type: ['string', 'null'] },
          section: { type: 'string', enum: SECTIONS },
          main_event: { type: 'string' },
          second_event: {
            type: ['object', 'null'],
            properties: { event: { type: 'string' }, connected_by: { type: ['integer', 'null'] } },
            required: ['event', 'connected_by'],
          },
          kind: { type: 'string', enum: ['event', 'reaction', 'picture'] },
          reaction_to: { type: ['string', 'null'] },
          deaths: { type: ['integer', 'null'] },
          higher_deaths: {
            type: ['object', 'null'],
            properties: { number: { type: 'integer' }, source: pairSchema },
            required: ['number', 'source'],
          },
          claim_by: { ...pairSchema, type: ['object', 'null'] },
          claim_about: { type: ['string', 'null'], enum: ['number', 'blame', 'own_reason', null] },
          place: { ...pairSchema, type: ['object', 'null'] },
          names: { type: 'array', items: pairSchema },
          event_date: { type: ['string', 'null'] },
          old_event: { type: ['string', 'null'] },
          new_fact: { type: ['string', 'null'] },
          english: languageSchema,
          urdu: languageSchema,
        },
        required: [
          'story_ref',
          'what_changed',
          'section',
          'main_event',
          'second_event',
          'kind',
          'reaction_to',
          'deaths',
          'higher_deaths',
          'claim_by',
          'claim_about',
          'place',
          'names',
          'event_date',
          'old_event',
          'new_fact',
          'english',
          'urdu',
        ],
      },
    },
  },
  required: ['stories'],
};
