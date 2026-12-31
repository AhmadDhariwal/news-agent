import { joiningRequest } from '../../../src/ai/ai-request.js';

const prompt = includeText('prompts/editor.md');
const { stories, ai } = $input.first().json.work;
const isUseful = stories.length > 1 && stories.some((story) => story.state !== 'sent');
return [
  {
    json: isUseful
      ? {
          index: 0,
          purpose: 'joining',
          request: joiningRequest(prompt, stories),
          known: { storyIds: stories.map((story) => story.story_id) },
          ai,
          ...$('Group and rank').first().json.budget,
        }
      : { nothing: true },
  },
];
