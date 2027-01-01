import {
  countBy,
  countPublisherGroups,
  smallPublishersOf,
} from '../../../src/editions/edition-plan.js';
import { toEmailStory } from '../../../src/editions/edition.js';
import { buildEdition, chooseHeadlines } from '../../../src/editions/build-edition.js';
import { renderEmail } from '../../../src/email/email-render.js';

const template = includeText('templates/newsletter.html');
const { date, slot, is_test } = $('When called by Main').first().json;
const {
  settings,
  mail,
  categories,
  stories,
  headlines,
  pairs,
  known_titles,
  poem,
  shown_before_ms,
  last_lead,
} = $input.first().json.edition;
const nowMs = Date.now();
const { chosen, left_out, used_headline_ids } = buildEdition({
  stories,
  headlines,
  nowMs,
  slot,
  settings,
  lastLead: last_lead,
});
const moreHeadlines = chooseHeadlines({
  articles: headlines,
  pairs,
  shownBeforeMs: shown_before_ms,
  nowMs,
  slot,
  settings,
  usedIds: used_headline_ids,
  knownTitles: known_titles,
  stories: chosen,
});
const email = renderEmail(
  {
    date,
    slot,
    is_test,
    categories,
    stories: chosen.map(toEmailStory),
    headlines: moreHeadlines,
    poem,
  },
  template,
);
// If the email was too large, some items were left out. Only what was really sent is recorded.
const sent = email.storyIndexes.map((index) => chosen[index]);

return [
  {
    json: {
      from: mail.from,
      to: mail.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      // repeats: other stories about the same event. After sending they become one story, so they
      // do not come back in the next email.
      items: sent.map((story) => ({
        version_id: story.version_id,
        read_also: story.read_also,
        ...(story.repeats
          ? { story_id: story.story_id, importance: story.importance, repeats: story.repeats }
          : {}),
      })),
      headlines: moreHeadlines.slice(0, email.headlineCount),
      poem_id: poem?.id ?? null,
      numbers: {
        sections: countBy(sent.map((story, index) => (index === 0 ? 'lead' : story.category))),
        world_regions: countBy(
          sent
            .filter((story) => story.category === 'world')
            .map((story) => story.world_region ?? 'other'),
        ),
        text_from: countBy(sent.map((story) => story.text_source ?? 'feed_summary')),
        // Explained by AI / all, by section.
        ai_by_section: Object.fromEntries(
          Object.entries(
            countBy(sent.map((story, index) => (index === 0 ? 'lead' : story.category))),
          ).map(([section, total]) => {
            const aiCount = sent.filter(
              (story, index) => story.is_ai && (index === 0 ? 'lead' : story.category) === section,
            ).length;
            return [section, `${aiCount}/${total}`];
          }),
        ),
        publishers: countBy(
          sent.flatMap((story) => [...new Set(story.sources.map((source) => source.name))]),
        ),
        // Feeds of one publisher count once: Geo with Jang, both Aaj sites, both BBC sites.
        publisher_groups: countPublisherGroups(sent),
        only_small_publishers: countBy(sent.flatMap(smallPublishersOf)),
        without_ai: sent.filter((story) => !story.is_ai).length,
        with_why_it_matters: sent.filter((story) => story.content_en?.why_it_matters).length,
        updates: sent.filter((story) => story.was_sent && story.what_changed).length,
        read_also_links: sent.reduce((total, story) => total + story.read_also.length, 0),
        left_out: {
          ...countBy(left_out.map(({ reason }) => reason)),
          ...(chosen.length > sent.length
            ? { 'email was too large': chosen.length - sent.length }
            : {}),
        },
        size_kb: Math.round(Buffer.byteLength(email.html) / 102.4) / 10,
      },
    },
  },
];
