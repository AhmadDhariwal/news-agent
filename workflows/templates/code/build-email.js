import { chooseHeadlines } from '../../../src/editor.js';
import { toEmailStory } from '../../../src/edition.js';
import { renderEmail } from '../../../src/email-render.js';
import { balanceStories } from '../../../src/rank.js';

const template = includeText('templates/newsletter.html');
const { date, slot, is_test } = $('When called by Main').first().json;
const { settings, mail, categories, stories, headlines, pairs, poem, shown_before_ms } = $input.first().json.edition;
const nowMs = Date.now();
const chosen = balanceStories(stories, {
  limit: settings.max_stories,
  maxPerCategory: settings.max_stories_per_category,
  minImportance: settings.min_importance ?? 4,
  nowMs,
  slot,
  settings,
});
const moreHeadlines = chooseHeadlines({ articles: headlines, pairs, shownBeforeMs: shown_before_ms, nowMs, slot, settings });
const email = renderEmail({ date, slot, is_test, categories, stories: chosen.map(toEmailStory), headlines: moreHeadlines, poem }, template);

return [{ json: {
  from: mail.from,
  to: mail.to,
  subject: email.subject,
  html: email.html,
  text: email.text,
  // If the email was too large, the last items were left out. Only what was really sent is recorded.
  version_ids: chosen.slice(0, email.storyCount).map((story) => story.version_id),
  headlines: moreHeadlines.slice(0, email.headlineCount),
  poem_id: poem?.id ?? null,
} }];
