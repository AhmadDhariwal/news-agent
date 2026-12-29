import { storyRequests, writingRequest } from '../../../src/ai-request.js';

// All questions are asked at the same time. The stories of this email come first.
const prompt = includeText('prompts/editor.md');
const { stories } = $input.first().json;
const { settings } = $('Load the stories that need text').first().json.work;
const items = [];
for (let i = 0; i < stories.length; i += settings.ai_writing_batch_size) {
  const batch = stories.slice(i, i + settings.ai_writing_batch_size);
  items.push({ json: { index: items.length, purpose: 'writing', request: writingRequest(prompt, batch), known: { stories: storyRequests(batch), is_last_try: false }, ai: settings, deadline: $('Group and rank').first().json.deadline } });
}
return items;
