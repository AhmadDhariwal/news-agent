import { answerText } from '../../../src/ai/ai-request.js';
import { validateJoining } from '../../../src/ai/joining.js';
import { validateTriage } from '../../../src/ai/sorting.js';
import { validateWriting } from '../../../src/ai/writing-validation.js';

const questions = $('Keep the allowed questions')
  .all(0, $runIndex)
  .map((item) => item.json);
return $input.all().map((item, position) => {
  const { index, purpose, known, usage_id, ai } = questions[position];
  const answer = { index, usage_id, ok: false, error: null, result: null };
  try {
    const text = answerText(item.json);
    if (purpose === 'sorting') answer.result = validateTriage(text, known);
    else if (purpose === 'joining') answer.result = validateJoining(text, known.storyIds);
    else
      answer.result = validateWriting(text, known.stories, {
        isLastTry: known.is_last_try,
        mayWait: known.may_wait,
        oldDays: ai.old_event_days,
      });
    answer.ok = true;
  } catch (error) {
    answer.error = error.message.slice(0, 200);
  }
  return { json: answer, pairedItem: position };
});
