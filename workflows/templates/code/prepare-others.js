import { writingQuestions } from '../../../src/ai/ai-request.js';
import { orderOthers } from '../../../src/editions/editor.js';

// Only now, when the stories of this email are finished: good stories that did not fit. They have
// one try. If it fails, or if an important fact is missing, they wait for the next edition.
// When a story moved from Pakistan to World, another Pakistan story is written first.
const { stories } = $('Read the articles').first().json;
const { settings } = $('Load the stories that need text').first().json.work;
const versionsOf = (name) => ($(name).isExecuted ? ($(name).first()?.json?.versions ?? []) : []);
const others = orderOthers(stories, [
  ...versionsOf('Use the good texts'),
  ...versionsOf('Use the text or the original'),
]);
const batches = [];
for (let i = 0; i < others.length; i += settings.ai_writing_batch_size)
  batches.push(others.slice(i, i + settings.ai_writing_batch_size));
const questions = writingQuestions(includeText('prompts/editor.md'), batches, {
  ai: settings,
  budget: $('Group and rank').first().json.budget,
  isLastTry: true,
  mayWait: true,
});
return questions.length > 0 ? questions.map((json) => ({ json })) : [{ json: { nothing: true } }];
