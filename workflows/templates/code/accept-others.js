import { collectTexts } from '../../../src/editions/editor.js';

const { stories } = $('Read the articles').first().json;
const { versions, refused, weak } = collectTexts(
  stories,
  $('Prepare the other questions')
    .all()
    .map((item) => item.json),
  $input.all().map((item) => item.json),
  1,
);
return [
  {
    json: {
      versions,
      refused,
      weak,
      waiting: stories.filter((story) => !story.is_selected).length - versions.length - weak.length,
    },
  },
];
