import { collectTexts, storiesToWriteAgain } from '../../../src/editions/editor.js';

const { stories } = $('Read the articles').first().json;
const { versions, refused, weak } = collectTexts(
  stories,
  $('Prepare the writing questions')
    .all()
    .map((item) => item.json),
  $input.all().map((item) => item.json),
  1,
);
return [{ json: { versions, refused, weak, again: storiesToWriteAgain(stories, refused) } }];
