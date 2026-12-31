// A question without a number is not asked: the daily limit or the time is used up, or no model
// answers.
const questions = (
  $runIndex === 0
    ? $('When asked by another workflow').all()
    : $('Questions for the backup model').all(0, $runIndex - 1)
).map((item) => item.json);
const reserved = new Map($input.all().map((item) => [item.json.index, item.json]));
const allowed = questions
  .filter((question) => reserved.get(question.index)?.usage_id)
  .map((question) => ({
    json: {
      ...question,
      model: reserved.get(question.index).model,
      usage_id: reserved.get(question.index).usage_id,
    },
  }));
return allowed.length > 0 ? allowed : [{ json: { nothing: true } }];
