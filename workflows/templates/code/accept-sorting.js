import { sortedStories } from '../../../src/editions/candidates.js';

const { batch, queue } = $('Take the next batch').all(0, $runIndex)[0].json;
const { ok, result } = $input.first().json;
const recentStories = $('Load recent stories').all(0, $runIndex)[0]?.json?.context?.stories ?? [];
const missing = new Set(ok ? result.missing : batch.candidates.map((candidate) => candidate.id));
const left = batch.candidates.filter((candidate) => missing.has(candidate.id));
const stories = ok ? sortedStories(batch.candidates, result.stories, recentStories) : [];
const articlesIn = (candidates) =>
  candidates.reduce((sum, candidate) => sum + candidate.full_article_ids.length, 0);
let byRule = 0;
if (left.length > 0 && !batch.is_second_try) {
  // Only what is missing is asked again, in smaller batches.
  const size = Math.max(1, Math.ceil(left.length / (ok ? 1 : 2)));
  for (let i = 0; i < left.length; i += size)
    queue.push({ candidates: left.slice(i, i + size), is_second_try: true });
} else if (left.length > 0) {
  stories.push(...sortedStories(left, null));
  byRule = articlesIn(left);
}
return [
  {
    json: {
      stories,
      queue,
      sorted_by_ai: articlesIn(batch.candidates) - articlesIn(left),
      sorted_by_rule: byRule,
    },
  },
];
