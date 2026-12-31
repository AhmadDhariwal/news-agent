import { chooseCandidates } from '../../../src/editions/candidates.js';

const { settings, articles, pairs } = $input.first().json.news;
const nowMs = Date.now();
const { candidates } = chooseCandidates({ articles, pairs, nowMs, settings });
const { date, slot, is_test } = $('When called by Main').first()?.json ?? {};
const slotMs = Date.parse(`${date}T${slot}:00+05:00`);
const queue = [];
for (let i = 0; i < candidates.length; i += settings.ai_batch_size)
  queue.push({ candidates: candidates.slice(i, i + settings.ai_batch_size), is_second_try: false });
const fresh = articles.filter((article) => article.story_id === null);
const forAi = fresh.filter((article) => article.ai_mode === 'full').length;
const inQueue = candidates.reduce((sum, candidate) => sum + candidate.full_article_ids.length, 0);
return [
  {
    json: {
      started_at: new Date(nowMs).toISOString(),
      // Every question carries these limits. No new request starts after the deadline. The limit
      // per edition counts from the
      // time of the edition, so a run that is repeated after a crash shares it with the first one.
      budget: {
        deadline: new Date(nowMs + settings.editor_max_seconds * 1000).toISOString(),
        edition_since: new Date(
          is_test || Number.isNaN(slotMs) ? nowMs : Math.min(slotMs, nowMs),
        ).toISOString(),
        edition_limit: Math.min(settings.ai_edition_cap, Math.floor(settings.ai_daily_cap / 5)),
      },
      queue,
      counts: {
        fresh_articles: fresh.length,
        for_ai: forAi,
        restricted: fresh.length - forAi,
        to_sort: inQueue,
        over_the_limit: forAi - inQueue,
      },
    },
  },
];
