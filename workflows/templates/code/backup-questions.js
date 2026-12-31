// Gemini often answers "503 unavailable" for one model while another one works. Each question gets
// one more chance at the other model.
const failed = new Set(
  $('Check the answers')
    .all(0, $runIndex)
    .map((item) => item.json)
    .filter((answer) => answer.error?.startsWith('No answer'))
    .map((answer) => answer.index),
);
const questions =
  $runIndex > 0
    ? []
    : $('Keep the allowed questions')
        .all(0, 0)
        .map((item) => item.json)
        .filter((question) => failed.has(question.index) && question.ai.ai_fallback_model)
        .map((question) => ({
          json: {
            ...question,
            model:
              question.model === question.ai.ai_fallback_model
                ? question.ai.ai_model
                : question.ai.ai_fallback_model,
          },
        }));
return questions.length > 0 ? questions : [{ json: { nothing: true } }];
