import { sortedStories } from '../../../src/editor.js';

const { candidates } = $('For each batch of articles').first().json;
const { ok, stories } = $input.first().json;
return [{ json: { stories: sortedStories(candidates, ok ? stories : null) } }];
