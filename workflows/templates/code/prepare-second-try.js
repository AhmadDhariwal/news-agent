import { writingQuestions } from '../../../src/ai/ai-request.js';

// Smaller batches, with the reason why the first text was refused. The lead is asked alone.
const { again } = $('Use the good texts').first().json;
const { settings } = $('Load the stories that need text').first().json.work;
const batches = again.filter((story) => story.is_lead).map((story) => [story]);
const others = again.filter((story) => !story.is_lead);
for (let i = 0; i < others.length; i += settings.ai_second_try_batch_size)
  batches.push(others.slice(i, i + settings.ai_second_try_batch_size));
return writingQuestions(includeText('prompts/editor.md'), batches, {
  ai: settings,
  budget: $('Group and rank').first().json.budget,
  isLastTry: true,
}).map((json) => ({ json }));
