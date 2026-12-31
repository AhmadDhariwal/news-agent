// Starts the local database and the n8n editor, and fills both. Safe to run again.
// Changes made in the editor are kept. To replace them with the version from the repository: npm
// start -- --overwrite
import path from 'node:path';
import { connect } from './lib/database.js';
import { compose } from './lib/docker.js';
import { builtWorkflows, compareEditor, importToEditor } from './lib/editor.js';
import { localDatabaseUrl, readEnvFile, requireVariables, ROOT, SECRET_NAMES } from './lib/env.js';
import { applyMigrations } from './lib/migrations.js';
import { buildCredentials } from './lib/n8n.js';
import { saveSetting, syncConfig } from './lib/sync-config.js';

const env = readEnvFile('.env');
requireVariables(env, SECRET_NAMES);
const up = await compose(['up', '-d', '--wait']);
if (up.code !== 0) throw new Error(`Docker Compose failed:\n${up.output}`);

const db = await connect(localDatabaseUrl());
try {
  await applyMigrations(db, path.join(ROOT, 'database', 'migrations'));
  await syncConfig(db, path.join(ROOT, 'config'));
  await saveSetting(db, 'mail', { from: env.GMAIL_USER, to: env.MAIL_TO });
} finally {
  await db.close();
}
console.log('Database ready.');

await importToEditor(
  'credentials',
  buildCredentials({
    ...env,
    DATABASE_URL: localDatabaseUrl().replace('127.0.0.1:5433', 'postgres:5432'),
  }),
);
const states = await compareEditor();
const changed = states.filter(({ state }) => state === 'changed');
if (changed.length > 0 && !process.argv.includes('--overwrite')) {
  console.log(
    `Different in the editor, not replaced: ${changed.map(({ name }) => name).join(', ')}. See: npm run export-check`,
  );
} else if (states.some(({ state }) => state !== 'same')) {
  await importToEditor('workflow', await builtWorkflows());
  console.log('Workflows imported.');
}
console.log('n8n editor: http://127.0.0.1:5678');
