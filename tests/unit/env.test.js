import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cloudTestDatabaseUrl, redact, requireVariables } from '../../scripts/lib/env.js';
import { buildCredentials } from '../../scripts/lib/n8n.js';

const env = {
  DATABASE_URL: 'postgresql://user:p%40ss@db.example.com/news?sslmode=require',
  GEMINI_API_KEY: 'key-123',
  GMAIL_USER: 'sender@example.com',
  GMAIL_APP_PASSWORD: 'abcd efgh',
  MAIL_TO: 'reader@example.com',
};

test('missing variables are named, values are never shown', () => {
  assert.throws(() => requireVariables({ A: 'secret', B: ' ' }, ['A', 'B']), {
    message: 'Missing environment variables: B',
  });
});

test('secrets are removed from log text in every form', () => {
  const text = `${env.DATABASE_URL} p@ss db.example.com key-123 abcdefgh sender@example.com reader@example.com`;
  assert.doesNotMatch(redact(text, env), /p@ss|p%40ss|db\.example|key-123|abcd|@example/);
});

test('the cloud test never uses the live database', () => {
  const live = 'postgresql://user:one@ep-cool-sun-123.region.aws.neon.tech/news?sslmode=require';
  const url = (host) => `postgresql://other:two@${host}/news?sslmode=require`;
  const check = (value) => () =>
    cloudTestDatabaseUrl({ DATABASE_URL: live, CLOUD_TEST_DATABASE_URL: value });
  for (const empty of [undefined, '', '  '])
    assert.throws(check(empty), /CLOUD_TEST_DATABASE_URL is missing/);
  for (const host of [
    'ep-cool-sun-123.region.aws.neon.tech',
    'ep-cool-sun-123-pooler.region.aws.neon.tech',
    'EP-cool-sun-123.region.aws.neon.tech:5432',
  ]) {
    assert.throws(check(url(host)), /same host as DATABASE_URL/);
  }
  assert.throws(
    check('not an address'),
    (error) =>
      /not a valid address/.test(error.message) && !error.message.includes('not an address'),
  );
  assert.equal(
    check(url('ep-other-moon-456.region.aws.neon.tech'))(),
    url('ep-other-moon-456.region.aws.neon.tech'),
  );
  assert.doesNotMatch(
    redact(url('ep-other-moon-456.region.aws.neon.tech'), {
      CLOUD_TEST_DATABASE_URL: url('ep-other-moon-456.region.aws.neon.tech'),
    }),
    /two|other-moon/,
  );
});

test('credentials decode the password and keep certificate checks on', () => {
  const [postgres, , smtp] = buildCredentials(env);
  assert.equal(postgres.data.password, 'p@ss');
  assert.equal(postgres.data.ssl, 'require');
  assert.equal(postgres.data.allowUnauthorizedCerts, false);
  assert.equal(smtp.data.password, 'abcdefgh');
});
