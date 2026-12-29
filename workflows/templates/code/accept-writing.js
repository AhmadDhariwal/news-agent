import { writtenVersions } from '../../../src/editor.js';

const questions = $('Prepare the writing questions').all().map((item) => item.json);
const answers = new Map($input.all().map((item) => [item.json.index, item.json]));
const written = [];
const reasons = new Map();
for (const { index, known } of questions) {
  const answer = answers.get(index);
  if (answer?.ok) {
    written.push(...answer.result.stories);
    for (const { story_ref, reason } of answer.result.refused) reasons.set(story_ref, reason);
  } else for (const { story_ref } of known.stories) reasons.set(story_ref, answer?.error ?? 'No answer');
}
const { stories } = $('Read the articles').first().json;
const again = stories.filter((story) => reasons.has(story.story_id)).map((story) => ({ ...story, refused_because: reasons.get(story.story_id) }));
return [{ json: {
  versions: writtenVersions(stories, written),
  refused: [...reasons].map(([story_id, reason]) => ({ story_id, attempt: 1, reason })),
  again,
} }];
