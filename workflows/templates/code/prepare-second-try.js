import { storyRequests, writingRequest } from '../../../src/ai-request.js';

// Smaller batches, with the reason why the first text was refused.
const prompt = includeText('prompts/editor.md');
const { again } = $('Use the good texts').first().json;
const { settings } = $('Load the stories that need text').first().json.work;
const size = settings.ai_second_try_batch_size;
const items = [];
for (let i = 0; i < again.length; i += size) {
  const batch = again.slice(i, i + size);
  items.push({ json: { index: items.length, purpose: 'writing', request: writingRequest(prompt, batch), known: { stories: storyRequests(batch), is_last_try: true }, ai: settings, deadline: $('Group and rank').first().json.deadline } });
}
return items;
