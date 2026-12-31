import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScenario } from './setup.js';

test('a forgotten article and a refused story are asked again, and the backup model answers when the main one is down', async () => {
  const s = await createScenario('second_try');
  try {
    s.web.ai = 'main model down';
    let sortings = 0;
    let writings = 0;
    s.web.change = (answer) => {
      if (answer.stories?.[0]?.article_ids) {
        sortings += 1;
        return sortings === 1 ? { stories: answer.stories.slice(1) } : answer;
      }
      if (!answer.stories) return answer;
      writings += 1;
      if (writings === 1) answer.stories[0].english.what_happened = 'It killed 98765 people.';
      return answer;
    };
    const { code, output } = await s.run();
    assert.equal(code, 0, output);
    assert.deepEqual([sortings, writings], [2, 2]);
    assert.ok(
      !s.mail.mails[0].html.includes('98765') &&
        !s.mail.mails[0].html.includes('not explained by AI'),
    );
    assert.equal(
      (await s.rows('SELECT count(*)::int AS n FROM story_versions WHERE is_ai'))[0].n,
      3,
    );
    assert.deepEqual(await s.rows('SELECT attempt, reason FROM story_refusals'), [
      { attempt: 1, reason: 'english what_happened has a number that is not in the source: 98765' },
    ]);
  } finally {
    await s.close();
  }
});
