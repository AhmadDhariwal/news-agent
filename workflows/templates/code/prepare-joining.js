import { joiningRequest } from '../../../src/ai-request.js';

const prompt = includeText('prompts/editor.md');
const { stories, ai } = $input.first().json.work;
const isUseful = stories.length > 1 && stories.some((story) => story.state !== 'sent');
return [{ json: isUseful ? {
  index: 0,
  purpose: 'joining',
  request: joiningRequest(prompt, stories),
  known: { storyIds: stories.map((story) => story.story_id) },
  ai,
  deadline: $('Group and rank').first().json.deadline,
} : { nothing: true } }];
