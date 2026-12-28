import { storyVersions } from '../../../src/editor.js';

const { stories } = $('For each batch of stories').first().json;
const { ok, stories: answer } = $input.first().json;
return [{ json: { versions: storyVersions(stories, ok ? answer : null) } }];
