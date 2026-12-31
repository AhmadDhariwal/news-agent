import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScenario } from './setup.js';

test('an error in the website cards never stops or delays the email', async () => {
  const s = await createScenario('cards_error');
  try {
    // Apply migrations first, then make saving into headline_checks fail with a database error.
    await s.migrate();
    await s.rows(`
      CREATE FUNCTION fail_card_checks() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'website cards broken';
      END;
      $$
    `);
    await s.rows(`
      CREATE TRIGGER fail_card_checks_trigger
        BEFORE INSERT ON headline_checks
        FOR EACH ROW EXECUTE FUNCTION fail_card_checks()
    `);

    const first = await s.run();
    // The run records the cards error, while the email itself was already sent and recorded.
    assert.equal(first.code, 1, first.output);
    assert.equal(s.mail.mails.length, 1);
    assert.ok(s.mail.mails[0].html.includes('AI explanation.'));
    assert.deepEqual(await s.rows('SELECT status FROM editions'), [{ status: 'sent' }]);
    assert.equal((await s.rows('SELECT count(*)::int AS n FROM headline_checks'))[0].n, 0);
    const [{ status, details }] = await s.rows(
      'SELECT status, details FROM run_log ORDER BY started_at LIMIT 1',
    );
    assert.equal(status, 'failed');
    assert.equal(details.publisher?.status, 'sent');
    assert.match(details.cards?.error ?? '', /headline_checks|website cards broken/);

    // A second run never sends the same edition again, even after a cards error.
    await s.run();
    const editionsSent = s.mail.mails.filter((mail) => mail.subject.includes('Brief:'));
    assert.equal(editionsSent.length, 1);
  } finally {
    await s.close();
  }
});
