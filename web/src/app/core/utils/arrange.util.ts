// Decides which story stands where on Today, so that no row has a hole. Nothing here knows about HTML.
import { Story } from '@core/models/story.model';
import { SECTIONS } from '@core/constants/sections.constants';

/** How many stories stand in each row so no row has a hole (e.g. 7 in 3 -> [3, 2, 2], 6 in 4 -> [3, 3]). */
export function rowSizes(count: number, columns: number): number[] {
  if (count <= 0) return [];
  const rows = Math.ceil(count / columns);
  const base = Math.floor(count / rows);
  const extra = count % rows;
  return [...Array<number>(extra).fill(base + 1), ...Array<number>(rows - extra).fill(base)];
}

export const hasPicture = (story: Story) => !!story.image_url;

/** Stories with a picture first. Otherwise the order stays. */
export const picturesFirst = (stories: Story[]) => [
  ...stories.filter(hasPicture),
  ...stories.filter((story) => !hasPicture(story)),
];

/** The first story with a picture, or the first one. */
export const firstPicture = (stories: Story[], has = hasPicture) => stories.find(has) ?? stories[0];

export interface Section {
  id: string;
  name: string;
  ur: string;
  link: string;
  stories: Story[];
}

/** One section with its large story, the stories beside it and the rows below. */
export interface Split {
  large: Story;
  beside: Story[];
  below: Story[];
}

const letters = ({ content_en: en, content_ur: ur }: Story) =>
  (en?.what_happened?.length ?? 0) + (ur?.what_happened?.length ?? 0);

/** The large story of Pakistan stands beside three others, so it also needs enough to read. */
function chooseLarge(stories: Story[], has: typeof hasPicture) {
  const candidates = stories.filter(has).slice(0, 4);
  const enough = candidates.find((story) => letters(story) >= 250);
  return enough ?? candidates.sort((a, b) => letters(b) - letters(a))[0];
}

function split(stories: Story[], large: Story, beside: number): Split {
  const rest = picturesFirst(stories.filter((story) => story !== large));
  return { large, beside: rest.slice(0, beside), below: rest.slice(beside) };
}

/**
 * Pakistan: one large story and up to 3 beside it. Fewer than 4 stories, or stories without any
 * picture, stand in equal rows. `has` knows which pictures did not load.
 */
export function splitMain(stories: Story[], has = hasPicture): Split | null {
  if (stories.length < 4 || !stories.some(has)) return null;
  // With 5 stories, 2 beside and 2 below. With 3 beside, one alone would stay below.
  return split(stories, chooseLarge(stories, has), stories.length === 5 ? 2 : 3);
}

/** A small section over the full width: the picture on one side, up to 3 stories on the other. */
export function splitWide(stories: Story[], has = hasPicture): Split {
  return split(stories, firstPicture(stories, has), stories.length === 4 ? 1 : 2);
}

/** Small sections with 3 or more stories stand in pairs. Every other one gets the full width. */
export function pairSmall(sections: Section[]): Section[][] {
  const large = sections.filter((section) => section.stories.length >= 3);
  const paired = large.slice(0, large.length - (large.length % 2));
  const groups: Section[][] = [];
  for (const section of sections) {
    const place = paired.indexOf(section);
    if (place < 0) groups.push([section]);
    // The pair stands where its first section stands.
    else if (place % 2 === 0) groups.push([section, paired[place + 1]]);
  }
  return groups;
}

/** A story, or another one about the same event, is only once on a page. */
export function onePerEvent(stories: Story[]) {
  const seen = new Set<string>();
  return stories.filter((story) => {
    const keys = [
      'story ' + story.story_id,
      ...(story.event_id ? ['event ' + story.event_id] : []),
    ];
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
}

const inSections = (stories: Story[], limits: { main: number; small: number }): Section[] =>
  SECTIONS.map(({ id, name, ur, link, main }) => ({
    id,
    name,
    ur,
    link,
    stories: stories
      .filter((story) => story.category === id)
      .slice(0, main ? limits.main : limits.small),
  })).filter((section) => section.stories.length);

/** The four most important stories after the main one, best with a picture. */
function important(stories: Story[]) {
  if (stories.length < 4) return stories;
  const byImportance = [...stories].sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0));
  const chosen = picturesFirst(byImportance).slice(0, 4);
  return byImportance.filter((story) => chosen.includes(story));
}

export interface FullPage {
  lead?: Story;
  four: Story[];
  sinceEmail: Story[];
  sections: Section[];
}

/** Today in Full view. An email appears completely. Without an email each section has a limit. */
export function fullPage(all: Story[], complete: boolean, columns = 3): FullPage {
  const stories = onePerEvent(all);
  const sinceEmail = stories.filter((story) => story.since_email);
  const [lead, ...rest] = stories.filter((story) => !story.since_email);
  const four = important(rest);
  const limits = complete ? { main: 100, small: 100 } : { main: 10, small: columns >= 5 ? 5 : 4 };
  const sections = inSections(
    rest.filter((story) => !four.includes(story)),
    limits,
  );
  return { lead, four, sinceEmail, sections };
}

/** Today in Quick view: 6/8/10 in Pakistan & World and 3/4/5 in others for 3/4/5 columns. Phones stay at 3. */
export function quickPage(all: Story[], columns: number, limited = true) {
  const stories = onePerEvent(all);
  const cols = Math.max(3, columns);
  const limits = columns === 1 ? { main: 3, small: 3 } : { main: cols * 2, small: cols };
  return {
    sinceEmail: stories.filter((story) => story.since_email).slice(0, limited ? cols : 5),
    sections: inSections(
      stories.filter((story) => !story.since_email),
      limited ? limits : { main: 100, small: 100 },
    ),
  };
}
