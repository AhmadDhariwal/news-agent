import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScenario } from './setup.js';

test('when the result of sending is unknown, the edition is not sent again and an alert arrives', async () => {
  const s = await createScenario('uncertain');
  try {
    s.mail.dropConnection = true;
    const first = await s.run();
    assert.equal(first.code, 1, first.output);
    assert.deepEqual(await s.rows('SELECT status FROM editions'), [{ status: 'failed' }]);
    const attempts = s.mail.mails.filter((mail) => mail.subject.includes('Brief:')).length;
    assert.equal(attempts, 1);

    s.mail.dropConnection = false;
    const second = await s.run();
    assert.equal(second.code, 0, second.output);
    assert.equal(s.mail.mails.filter((mail) => mail.subject.includes('Brief:')).length, attempts);
    const alert = s.mail.mails.at(-1);
    assert.match(alert.subject, /^\[ALERT\] News agent/);
    assert.match(alert.text, /edition of .* failed/);

    const mailsBefore = s.mail.mails.length;
    assert.equal((await s.run()).code, 0);
    assert.equal(s.mail.mails.length, mailsBefore, 'the same alert was sent twice');
  } finally {
    await s.close();
  }
});
