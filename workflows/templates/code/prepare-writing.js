import { writingRequest } from '../../../src/ai-request.js';

const prompt = includeText('prompts/editor.md');
const { stories } = $input.first().json;
const { settings } = $('Load the stories that need text').first().json.work;
return [{ json: {
  purpose: 'writing',
  request: writingRequest(prompt, stories),
  known: { storyRefs: stories.map((story) => story.story_id) },
  ai: settings,
} }];
