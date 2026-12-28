import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redact, requireVariables } from '../../scripts/lib/env.js';
import { buildCredentials } from '../../scripts/lib/n8n.js';

const env = {
  DATABASE_URL: 'postgresql://user:p%40ss@db.example.com/news?sslmode=require',
  GEMINI_API_KEY: 'key-123', GMAIL_USER: 'sender@example.com', GMAIL_APP_PASSWORD: 'abcd efgh', MAIL_TO: 'reader@example.com',
};

test('missing variables are named, values are never shown', () => {
  assert.throws(() => requireVariables({ A: 'secret', B: ' ' }, ['A', 'B']), { message: 'Missing environment variables: B' });
});

test('secrets are removed from log text in every form', () => {
  const text = `${env.DATABASE_URL} p@ss db.example.com key-123 abcdefgh sender@example.com reader@example.com`;
  assert.doesNotMatch(redact(text, env), /p@ss|p%40ss|db\.example|key-123|abcd|@example/);
});

test('credentials decode the password and keep certificate checks on', () => {
  const [postgres, , smtp] = buildCredentials(env);
  assert.equal(postgres.data.password, 'p@ss');
  assert.equal(postgres.data.ssl, 'require');
  assert.equal(postgres.data.allowUnauthorizedCerts, false);
  assert.equal(smtp.data.password, 'abcdefgh');
});
