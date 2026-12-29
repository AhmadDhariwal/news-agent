import { collectTexts } from '../../../src/editor.js';

const { stories } = $('Read the articles').first().json;
const { versions, refused, weak } = collectTexts(stories, $('Prepare the writing questions').all().map((item) => item.json), $input.all().map((item) => item.json), 1);
const reasons = new Map(refused.map(({ story_id, reason }) => [story_id, reason]));
const again = stories.filter((story) => story.is_selected && reasons.has(story.story_id)).map((story) => ({ ...story, refused_because: reasons.get(story.story_id) }));
return [{ json: { versions, refused, weak, again } }];
