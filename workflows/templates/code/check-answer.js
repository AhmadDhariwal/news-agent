import { validateTriage, validateWriting } from '../../../src/ai-schema.js';
import { answerText } from '../../../src/ai-request.js';

const { purpose, known } = $('When asked by another workflow').first().json;
// The second answer is the last one, so its correct stories are kept.
const result = { usage_id: $('Reserve a request').first().json.usage_id, ok: false, error: null, stories: null };
try {
  const text = answerText($input.first().json);
  result.stories = purpose === 'sorting' ? validateTriage(text, known) : validateWriting(text, known.storyRefs, { keepValid: $runIndex > 0 });
  result.ok = true;
} catch (error) {
  result.error = error.message.slice(0, 300);
}
return [{ json: result }];
