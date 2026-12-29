import { sortedStories } from '../../../src/editor.js';

const { batch, queue } = $('Take the next batch').all(0, $runIndex)[0].json;
const { ok, result } = $input.first().json;
const missing = new Set(ok ? result.missing : batch.candidates.map((candidate) => candidate.id));
const left = batch.candidates.filter((candidate) => missing.has(candidate.id));
const stories = ok ? sortedStories(batch.candidates, result.stories) : [];
let byRule = 0;
if (left.length > 0 && !batch.is_second_try) {
  // Only what is missing is asked again, in smaller batches.
  const size = Math.max(1, Math.ceil(left.length / (ok ? 1 : 2)));
  for (let i = 0; i < left.length; i += size) queue.push({ candidates: left.slice(i, i + size), is_second_try: true });
} else if (left.length > 0) {
  stories.push(...sortedStories(left, null));
  byRule = left.length;
}
return [{ json: { stories, queue, sorted_by_ai: batch.candidates.length - left.length, sorted_by_rule: byRule } }];
