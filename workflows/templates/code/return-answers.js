// One answer for every question, in the same order. The backup model's answer replaces the first
// one.
const answers = new Map();
for (let run = 0; $('Check the answers').isExecuted && run < 2; run += 1) {
  let items = [];
  try {
    items = $('Check the answers').all(0, run);
  } catch {
    break;
  }
  for (const { json } of items) answers.set(json.index, json);
}
return $('When asked by another workflow')
  .all()
  .map(({ json: { index } }) => {
    const {
      ok = false,
      error = 'Gemini was not asked: no requests or no time left',
      result = null,
    } = answers.get(index) ?? {};
    return { json: { index, ok, error, result } };
  });
