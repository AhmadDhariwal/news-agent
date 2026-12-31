import { collectTexts, originalVersions } from '../../../src/editions/editor.js';

const { again } = $('Use the good texts').first().json;
const { versions, refused, weak } = collectTexts(
  again,
  $('Prepare the second try')
    .all()
    .map((item) => item.json),
  $input.all().map((item) => item.json),
  2,
);
const done = new Set([...versions.map((version) => version.story_id), ...weak]);
// A story of this email without an accepted text gets its original text.
const original = originalVersions(again.filter((story) => !done.has(story.story_id)));
return [
  { json: { versions: [...versions, ...original], refused, weak, original: original.length } },
];
