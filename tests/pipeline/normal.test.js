import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScenario, SECRET_HEADLINE } from './setup.js';

test('a full run sends one correct email, and a second run sends and adds nothing', async () => {
  const s = await createScenario('normal');
  try {
    s.web.ai = 'invalid once';
    const first = await s.run();
    assert.equal(first.code, 0, first.output);

    // The email
    assert.equal(s.mail.mails.length, 1);
    const [mail] = s.mail.mails;
    assert.match(mail.to, /reader@example\.com/);
    assert.ok(mail.subject.startsWith(`${s.slot} Brief: AI headline`), mail.subject);
    for (const text of [
      'AI explanation.',
      'چلی میں زلزلہ آیا۔',
      'dir="rtl"',
      'https://alpha.example/quake',
      'https://beta.example/quake',
      'https://urdu.example/quake',
      SECRET_HEADLINE,
      'https://closed.example/harbour',
      'wikisource.org',
    ]) {
      assert.ok(mail.html.includes(text), `the email has no ${text}`);
    }
    assert.ok(!mail.html.includes('<script>'));
    assert.ok(mail.text.includes('AI explanation.'));

    // Restricted sources never reach AI, and a wrong answer is asked again once, in two halves. The
    // joining step repairs what the halves divided.
    assert.ok(
      s.web.aiRequests.length > 0 &&
        s.web.aiRequests.every(
          (body) => !body.includes(SECRET_HEADLINE) && !body.includes('SECRET-SNIPPET'),
        ),
    );
    assert.deepEqual(
      (await s.rows('SELECT purpose, status FROM ai_usage ORDER BY id')).map(
        (r) => `${r.purpose} ${r.status}`,
      ),
      ['sorting failed', 'sorting ok', 'sorting ok', 'joining ok', 'writing ok'],
    );

    // Pages on a private network are refused, so the feed text is used and the email still goes
    // out.
    assert.deepEqual(await s.rows('SELECT DISTINCT text_source FROM story_versions'), [
      { text_source: 'feed_summary' },
    ]);
    const [{ details }] = await s.rows(`SELECT details FROM run_log ORDER BY started_at LIMIT 1`);
    for (const part of [
      'sorted_by_ai',
      'stories_to_write',
      'text_from',
      'world_regions',
      'size_kb',
      'left_out',
    ])
      assert.ok(JSON.stringify(details).includes(part), `the report has no ${part}`);

    // The database
    assert.equal((await s.rows('SELECT count(*)::int AS n FROM articles'))[0].n, 6);
    assert.equal(
      (await s.rows('SELECT count(*)::int AS n FROM headline_checks WHERE shown'))[0].n,
      1,
    );
    assert.deepEqual(details.cards, { checked: 1, shown: 1 });
    assert.equal(
      (await s.rows('SELECT count(*)::int AS n FROM stories WHERE status = $$active$$'))[0].n,
      3,
    );
    assert.deepEqual(
      await s.rows(
        'SELECT status, jsonb_array_length(headlines) AS headlines, poem_id IS NOT NULL AS poem FROM editions',
      ),
      [{ status: 'sent', headlines: 1, poem: true }],
    );
    const failures = await s.rows(
      'SELECT id, consecutive_failures AS n FROM sources WHERE consecutive_failures > 0 ORDER BY id',
    );
    assert.deepEqual(failures, [
      { id: 'broken', n: 1 },
      { id: 'notafeed', n: 1 },
    ]);
    for (const secret of ['test-key', 'test password', 'reader@example.com'])
      assert.ok(!first.output.includes(secret));

    const second = await s.run();
    assert.equal(second.code, 0, second.output);
    assert.equal(s.mail.mails.length, 1);
    assert.equal((await s.rows('SELECT count(*)::int AS n FROM articles'))[0].n, 6);
    assert.equal(
      (await s.rows('SELECT count(*)::int AS n FROM headline_checks WHERE shown'))[0].n,
      1,
    );
    assert.equal((await s.rows('SELECT count(*)::int AS n FROM story_versions'))[0].n, 3);
  } finally {
    await s.close();
  }
});
