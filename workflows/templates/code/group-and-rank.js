import { chooseCandidates } from '../../../src/editor.js';

const { settings, articles, pairs } = $input.first().json.news;
const nowMs = Date.now();
const { candidates } = chooseCandidates({ articles, pairs, nowMs, settings });
const queue = [];
for (let i = 0; i < candidates.length; i += settings.ai_batch_size) queue.push({ candidates: candidates.slice(i, i + settings.ai_batch_size), is_second_try: false });
const fresh = articles.filter((article) => article.story_id === null);
const forAi = fresh.filter((article) => article.ai_mode === 'full').length;
const inQueue = candidates.reduce((sum, candidate) => sum + candidate.full_article_ids.length, 0);
return [{ json: {
  started_at: new Date(nowMs).toISOString(),
  // After this time no new request to Gemini starts.
  deadline: new Date(nowMs + settings.editor_max_seconds * 1000).toISOString(),
  queue,
  counts: { fresh_articles: fresh.length, for_ai: forAi, restricted: fresh.length - forAi, to_sort: inQueue, over_the_limit: forAi - inQueue },
} }];
