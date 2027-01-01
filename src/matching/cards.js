// Decides which headlines of BBC, DW, NPR and NDTV may be cards on the website. A card is never
// shown for an event that already has a story, also when unsure, and two cards never tell the same
// event. Headlines are compared in code only and never go to AI.
import { isLowPriorityTitle, isPicturePost } from '../editions/rank.js';
import { findCoveredHeadlines, matchHeadlines, removeRepeatedEvents } from './match.js';

// Returns one check for each headline: `{ article_id, story_id, shown }`. story_id is the story
// that the headline clearly belongs to, or null.
export function checkCards(stories, headlines) {
  const covered = findCoveredHeadlines(stories, headlines);
  const storyOf = new Map();
  for (const [story, matched] of matchHeadlines(stories, headlines))
    for (const headline of matched) storyOf.set(headline.id, story.story_id);
  const free = [...headlines]
    .sort((a, b) => b.published_ms - a.published_ms || b.id - a.id)
    .filter(
      (headline) =>
        !covered.has(headline.id) &&
        !storyOf.has(headline.id) &&
        !isLowPriorityTitle(headline.title) &&
        !isPicturePost(headline.title, headline.snippet),
    );
  const shown = new Set(removeRepeatedEvents(free).map(({ id }) => id));
  return headlines.map((headline) => ({
    article_id: headline.id,
    story_id: storyOf.get(headline.id) ?? null,
    shown: shown.has(headline.id),
  }));
}
