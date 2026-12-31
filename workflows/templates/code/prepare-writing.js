import { writingQuestions } from '../../../src/ai/ai-request.js';

// The stories of this email, all at the same time. The lead is first, and the sections take turns.
const { stories } = $input.first().json;
const { settings } = $('Load the stories that need text').first().json.work;
const batches = [];
const selected = stories.filter((story) => story.is_selected);
for (let i = 0; i < selected.length; i += settings.ai_writing_batch_size)
  batches.push(selected.slice(i, i + settings.ai_writing_batch_size));
const questions = writingQuestions(includeText('prompts/editor.md'), batches, {
  ai: settings,
  budget: $('Group and rank').first().json.budget,
  isLastTry: false,
});
return questions.length > 0 ? questions.map((json) => ({ json })) : [{ json: { nothing: true } }];
