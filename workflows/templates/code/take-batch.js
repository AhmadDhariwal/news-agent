// The first batch comes from the ranking, the next ones from what is left. Forgotten articles were
// added at the end.
const queue =
  $runIndex === 0
    ? $('Group and rank').first().json.queue
    : $('Use the answer or a simple rule').all(0, $runIndex - 1)[0].json.queue;
const [batch = null, ...rest] = queue;
return [{ json: { batch, queue: rest } }];
