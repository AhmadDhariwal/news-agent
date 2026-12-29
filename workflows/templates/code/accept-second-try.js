import { originalVersions, writtenVersions } from '../../../src/editor.js';

const { again } = $('Use the good texts').first().json;
const answers = new Map($input.all().map((item) => [item.json.index, item.json]));
const written = [];
const refused = [];
for (const { index, known } of $('Prepare the second try').all().map((item) => item.json)) {
  const answer = answers.get(index);
  if (answer?.ok) {
    written.push(...answer.result.stories);
    refused.push(...answer.result.refused.map(({ story_ref, reason }) => ({ story_id: story_ref, attempt: 2, reason })));
    refused.push(...answer.result.stories.filter((story) => story.note).map((story) => ({ story_id: story.story_ref, attempt: 2, reason: `saved without reading version: ${story.note}` })));
  } else refused.push(...known.stories.map(({ story_ref }) => ({ story_id: story_ref, attempt: 2, reason: answer?.error ?? 'No answer' })));
}
const done = new Set(written.map((story) => story.story_ref));
// A story for this email gets its original text. All others wait for the next edition.
const original = originalVersions(again.filter((story) => story.is_selected && !done.has(story.story_id)));
return [{ json: { versions: [...writtenVersions(again, written), ...original], refused, original: original.length, waiting: again.length - done.size - original.length } }];
